// The page around the terminal of /tabernetes/: the start button, full screen,
// the example buttons, the tabs, the node and the meter. The terminal itself is the release of
// https://github.com/jkroepke/tabernetes, used through its API createCluster.
(() => {
  const byId = (id) => document.getElementById(id);

  // A device or browser that opened the link of a remote node: the page is only that node. The
  // key is in the hash, so nothing here may change it.
  if (location.hash.startsWith("#join=")) {
    const { module, options } = JSON.parse(byId("tabernetes-options").textContent);
    const node = document.createElement("main");
    node.className = "tn-as-node";
    document.body.replaceChildren(node);
    import(module).then(({ invited, createNode }) => {
      if (!invited?.()) throw new Error("the link is not complete, or this page is too old for it");
      // proxy: its service worker gives a real node there more than one CPU.
      createNode({ ...options, terminal: node, css: false, proxy: {} });
    }).catch((e) => { node.textContent = `This browser cannot join: ${e.message}`; });
    return;
  }
  // A join link that is opened in this tab only changes the hash. The page loads again, as that
  // node. Analytics is turned off before, so that it cannot send the address with the key.
  const joinHere = () => {
    if (!location.hash.startsWith("#join=")) return;
    for (const entry of window.dataLayer ?? []) if (entry[0] === "config") window[`ga-disable-${entry[1]}`] = true;
    location.reload();
  };
  addEventListener("popstate", joinHere);
  addEventListener("hashchange", joinHere);

  const start = byId("tabernetes-start");
  const wrap = byId("tabernetes-wrap");
  const touch = matchMedia("(pointer: coarse)");

  /* ---- tabs ---- */
  // select(tab) shows the panel of a tab. The arrow keys, Home and End move
  // between the tabs.
  const tabs = (list, select) => {
    list.addEventListener("click", (e) => {
      const tab = e.target.closest("[role=tab]");
      if (tab) select(tab, e.detail > 0);
    });
    list.addEventListener("keydown", (e) => {
      const all = [...list.querySelectorAll("[role=tab]")];
      const at = all.indexOf(e.target.closest("[role=tab]"));
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
      if (at < 0 || to === undefined) return;
      e.preventDefault();
      const next = all.at(to % all.length);
      select(next, false);
      next.focus();
    });
  };
  const mark = (list, tab) => {
    for (const t of list.querySelectorAll("[role=tab]")) {
      t.setAttribute("aria-selected", String(t === tab));
      t.tabIndex = t === tab ? 0 : -1;
    }
  };
  const panelOf = (tab) => byId(tab.getAttribute("aria-controls"));

  let prepareShown = () => {}; // fills the card of a remote node
  const viewTabs = document.querySelector(".tn-tablist");
  const showView = (tab) => {
    mark(viewTabs, tab);
    for (const t of viewTabs.children) panelOf(t).inert = t !== tab;
    tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    prepareShown();
  };
  // The view of the address: #node, #docs or none of them. Another hash, such
  // as #run= of the release, belongs to the terminal.
  const fromAddress = () => showView([...viewTabs.children].find((t) => t.dataset.view === location.hash) ?? viewTabs.children[0]);
  const openView = (view) => {
    const tab = [...viewTabs.children].find((t) => t.dataset.view === view);
    if (!tab || tab.ariaSelected === "true") return;
    history.pushState(null, "", location.pathname + location.search + view);
    showView(tab);
  };
  const focusTerminal = () => cluster?.terminal?.focus();
  tabs(viewTabs, (tab, mouse) => {
    openView(tab.dataset.view);
    // With the mouse, go on typing at once. On a phone, that opens the keyboard.
    if (mouse && !tab.dataset.view && !touch.matches) focusTerminal();
  });
  addEventListener("popstate", fromAddress);
  fromAddress();

  const docs = byId("tn-view-docs");
  const docsTabs = docs.querySelector("[role=tablist]");
  tabs(docsTabs, (tab) => {
    mark(docsTabs, tab);
    for (const t of docsTabs.children) panelOf(t).hidden = t !== tab;
    byId("tn-docs-scroll").scrollTop = 0;
  });

  /* ---- downloads ---- */
  // The bar of a download: on gets the numbers of onProgress, end hides it. A release
  // that never calls onProgress has no bar.
  const download = (box, what) => {
    const bar = box.querySelector("progress"), text = box.querySelector("span");
    const mb = (bytes) => Math.round(bytes / 1048576);
    let last = null, since = 0, frame = 0;
    const draw = () => {
      frame = 0;
      const { loaded, total, cached } = last;
      if (total && loaded >= total) { box.hidden = true; return; }
      // The cache of the browser is quick: a bar for a moment only flickers.
      if (cached && performance.now() - since < 500) { frame = requestAnimationFrame(draw); return; }
      if (total) { bar.max = total; bar.value = loaded; } else bar.removeAttribute("value");
      text.textContent = `${cached ? "Loading" : "Downloading"} ${what}, ${mb(loaded)}${total ? ` of ${mb(total)}` : ""} MB`;
      box.hidden = false;
    };
    return {
      on(progress) {
        if (!last) since = performance.now();
        last = progress;
        frame ||= requestAnimationFrame(draw);
      },
      end() {
        cancelAnimationFrame(frame);
        frame = 0;
        last = null;
        box.hidden = true;
      },
    };
  };
  const planeLoad = download(byId("tn-download"), "the control plane");

  /* ---- the cluster ---- */
  // The API of the release: createCluster and runningCluster (docs/Embedding.md there).
  const { version, module, options } = JSON.parse(byId("tabernetes-options").textContent);
  let lib = null;
  const load = () => (lib ??= import(module).catch((e) => { lib = null; throw e; }));
  let cluster = null; // of createCluster
  let up = false; // the cluster had its first prompt
  Object.assign(options, {
    terminal: byId("tabernetes"),
    css: false, // the page has its own link
    hostname: "jkroepke.de",
    proxy: {}, // /tabernetes-proxy/sw.js
    status: byId("tabernetes-status"),
    links: true,
    onBusy: (busy) => onBusy(busy),
    onNodes: () => onNodes(),
    onStop: (how) => onStop(how),
    onProgress: (progress) => planeLoad.on(progress),
  });

  // All tabs share one control plane.
  let elsewhere = false; // another tab has booted it
  let booted = false; // this tab has it, or boots it
  let halted = ""; // how it was stopped: shutdown (it is kept), poweroff or reboot
  // label says on each button what it does: boot the control plane, join it, or
  // neither, because this tab has it.
  const label = (root = document) => {
    const to = booted ? "labelHere" : elsewhere ? "labelJoin" : halted === "shutdown" ? "labelStart" : "labelBoot";
    for (const b of root.querySelectorAll("[data-label-boot]")) {
      const text = b.dataset[to] ?? b.dataset.labelBoot;
      if (b.textContent !== text) b.textContent = text;
    }
    const is = elsewhere ? "elsewhere" : ["shutdown", "poweroff"].includes(halted) ? halted : "none";
    for (const el of root.querySelectorAll("[data-cluster]")) el.hidden = el.dataset.cluster !== is;
  };
  const look = async () => {
    if (booted || document.hidden) return;
    let found = false;
    try { found = (await (await load()).runningCluster(options))?.tabs > 0; } catch { /* boot() says it */ }
    if (booted) return;
    elsewhere = found;
    label();
  };
  setInterval(look, 3000);
  addEventListener("focus", look);
  document.addEventListener("visibilitychange", look);
  if (document.readyState === "complete") look();
  else addEventListener("load", look);

  /* ---- boot ---- */
  // boot resolves at the first prompt, and rejects when the cluster does not start.
  // After a shutdown it starts the cluster again.
  let booting = null;
  let broken = false; // it did not start: only a reload of the page tries again
  const why = (e) => e.message.replace(/^the cluster did not start: /, "");
  const hero = byId("tabernetes-hero");
  const boot = () => (booting ??= (async () => {
    if (broken) { location.reload(); await new Promise(() => {}); }
    booted = true;
    label();
    if (cluster) {
      halted = "";
      hero.hidden = true;
      wrap.hidden = false; // the new terminal measures the element
      await started(cluster.start());
      return;
    }
    let create;
    try {
      ({ createCluster: create } = await load());
    } catch (e) {
      booting = null;
      booted = false;
      label();
      byId("tabernetes-error").textContent = `The page could not load Tabernetes: ${e.message}`;
      throw e;
    }
    hero.hidden = true;
    wrap.hidden = false;
    // From now on, a link must not take the running cluster away.
    for (const a of document.querySelectorAll(".tn-header a, .tn-view a:not([href^='#'])")) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    cluster = create(options);
    await started(cluster.ready);
  })());
  const started = async (ready) => {
    try { await ready; } catch (e) {
      // Without booting, another tab stopped the cluster meanwhile: it can start again.
      if (booting) broken = true;
      booting = null;
      throw e;
    } finally { planeLoad.end(); }
  };
  const quietly = (e) => console.warn("tabernetes:", e); // the terminal or the page shows it
  start.addEventListener("click", () => boot().catch(quietly));

  /* ---- stop ---- */
  // The cluster was stopped, here, in the terminal or in another tab. All views are
  // as on the first visit again.
  const stoppers = []; // what each view does then
  const onStop = (how) => {
    up = booted = elsewhere = broken = false;
    booting = next = null;
    halted = how;
    if (document.fullscreenElement === wrap) document.exitFullscreen();
    wrap.classList.remove("tabernetes-fs");
    wrap.hidden = true;
    hero.hidden = false;
    planeLoad.end();
    for (const stop of stoppers) stop();
    onBusy(true);
    label();
    look(); // another tab may have started it again
  };

  /* ---- debug log ---- */
  // A text file for a bug report. What gives access to a cluster is taken out: tokens,
  // accept lines, relay topics and the key in a join link.
  let nodeOutput = ""; // all of the node in this tab, the view shows less
  const clean = (text) => text
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
    .replace(/(https?:\/\/)[^\s/@"']+@/g, "$1")
    .replace(/(https?:\/\/[^\s"'#]+)#[^\s"']*/g, "$1#[removed]")
    .replace(/(https?:\/\/[^\s/"']*ntfy[^\s/"']*\/)[^\s"']+/g, "$1[removed]")
    .replace(/\btabernetes-[\w-]{24}(?![\w-])/g, "[removed]")
    .replace(/\baccept\s+[\w-]{20,}/g, "accept [removed]")
    .replace(/\b[a-z0-9]{6}\.[a-z0-9]{16}\b/g, "[removed]")
    .replace(/[\w+/=-]{12,}\.[\w+/=-]{12,}\.[\w+/=-]{12,}/g, "[removed]")
    .replace(/[\w+/=-]{80,}/g, "[removed]");
  const debugLog = async () => {
    const ask = async (what) => {
      let timer;
      const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("no answer in 5 s")), 5000); });
      try {
        const v = await Promise.race([Promise.resolve().then(what), late]);
        return typeof v === "string" ? v : JSON.stringify(v, null, 2) ?? "-";
      } catch (e) { return `(${e.message})`; } finally { clearTimeout(timer); }
    };
    const none = "(the cluster was not booted)";
    const [use, logs] = await Promise.all([
      ask(() => (cluster ? up ? cluster.usage?.() : "(no prompt yet)" : none)),
      ask(() => (cluster ? cluster.logs?.() ?? "(this release does not tell them)" : none)),
    ]);
    const list = (cluster?.nodes ?? []).map(({ name, here, keep, remote, state, error }) => ({ name, here, keep, remote, state, error }));
    const text = clean([
      `Page: ${location.origin}${location.pathname}`,
      `Tabernetes: ${version || "?"}, ${module.split("/").pop()}`,
      `Browser: ${navigator.userAgent}`,
      `CPU cores: ${navigator.hardwareConcurrency}, cross-origin isolated: ${globalThis.crossOriginIsolated}`,
      `Time: ${new Date().toISOString()}, page open for ${Math.round(performance.now() / 1000)} s`,
      `\n==== nodes ====\n${JSON.stringify(list, null, 2)}`,
      `\n==== usage ====\n${use}`,
      `\n==== node in this tab ====\n${nodeOutput || "(not started)"}`,
      `\n==== control plane ====\n${logs}`,
    ].join("\n"));
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `tabernetes-debug-${new Date().toISOString().slice(0, 19).replace(/\D/g, "")}.txt` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  document.addEventListener("click", async (e) => {
    const button = e.target.closest?.("[data-debug]");
    if (!button) return;
    button.disabled = true;
    await debugLog().catch(quietly);
    button.disabled = false;
  });

  /* ---- commands ---- */
  let next = null; // the command to run at the first prompt
  const run = (command) => {
    if (!cluster || cluster.busy) return false;
    openView(""); // a hidden terminal takes no focus
    cluster.type(command).catch(quietly);
    // On a phone, the focus opens the keyboard. Only the tour needs it.
    if (!touch.matches || command === "tour") focusTerminal();
    return true;
  };
  const examples = [...wrap.querySelectorAll("[data-run]")];
  const docsRun = [...docs.querySelectorAll("[data-run]")];
  document.addEventListener("click", (e) => {
    const button = e.target.closest?.("[data-run]");
    if (!button) return;
    const { run: command } = button.dataset;
    if (run(command) || up) return;
    next = command;
    openView("");
    boot().catch(quietly);
  });
  const onBusy = (busy) => {
    if (!busy && !up) { up = true; broken = false; setTimeout(prepareShown, 0); }
    for (const b of examples) b.disabled = busy;
    // While the cluster boots, Run waits for the prompt.
    for (const b of docsRun) b.disabled = busy && up;
    if (busy || !next) return;
    const command = next;
    next = null;
    setTimeout(() => run(command), 0);
  };

  /* ---- nodes ---- */
  const nodes = () => cluster?.nodes ?? [];
  // unjoin removes a node from the cluster. It may be gone already.
  const unjoin = async (name) => {
    if (name && nodes().some((n) => n.name === name)) await cluster.unjoin(name).catch(quietly);
  };
  const showNodes = () => {
    // A command runs there: the reader sees it, and the button does nothing else.
    if (!run("kubectl get nodes -o wide")) { openView(""); focusTerminal(); }
  };
  const remotes = []; // the views "Remote Node"
  const watchers = []; // what looks at the nodes when one of them has changed
  // The nodes of a stopped cluster are no news.
  const onNodes = () => { if (!halted) for (const w of watchers) w(); };

  /* ---- the node in this tab ---- */
  // "join --here" of the release: a node in a VM of this tab.
  const nodeBoot = byId("tn-node-boot");
  if (nodeBoot) {
    const dot = byId("tn-node-dot");
    const log = byId("tn-node-log");
    const note = byId("tn-node-note");
    const status = byId("tn-node-status");
    const debug = byId("tn-node-shell"), show = byId("tn-node-show"), retry = byId("tn-node-retry"), louder = byId("tn-node-verbose"), remove = byId("tn-node-remove");
    let state = "idle"; // or starting, ready, failed
    let name = ""; // of the node, once it has one
    const imageLoad = download(byId("tn-node-download"), "the node image");
    let turn = 0; // counts the boots: what an earlier one still says is old

    const set = (to, text = "") => {
      state = to;
      byId("tn-node-start").hidden = to !== "idle";
      byId("tn-node-run").hidden = to === "idle";
      imageLoad.end();
      dot.hidden = to === "idle";
      dot.dataset.state = to;
      byId("tn-tab-node").title = to === "idle" ? "" : `The node: ${to}`;
      show.hidden = to !== "ready";
      debug.hidden = to !== "ready" || !!cluster?.shell;
      retry.hidden = louder.hidden = to !== "failed";
      remove.hidden = to !== "ready";
      status.textContent = text;
    };

    // The log is text of the node: only textContent, without the colors.
    let rest = ""; // an escape sequence that has not ended yet
    const write = (text) => {
      nodeOutput = (nodeOutput + text).slice(-4e6);
      const bottom = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
      const all = rest + text;
      rest = /\x1b(\[[0-9;?]*)?$/.exec(all)?.[0] ?? "";
      log.append(all.slice(0, all.length - rest.length)
        .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "").replace(/\r\n?/g, "\n"));
      while (log.childNodes.length > 2000) log.firstChild.remove();
      if (bottom) log.scrollTop = log.scrollHeight;
    };

    // The view shows the log or a shell. The shell stays open behind the log.
    const term = byId("tn-node-term"), again = byId("tn-node-again");
    const toLog = byId("tn-node-tolog"), toShell = byId("tn-node-toshell");
    let shell = null; // { of: the name of the node, sh: of cluster.shell, ended }
    const view = (it) => {
      term.hidden = it !== "shell";
      log.hidden = it === "shell";
      toLog.setAttribute("aria-pressed", String(it !== "shell"));
      toShell.setAttribute("aria-pressed", String(it === "shell"));
      again.hidden = it !== "shell" || !shell?.ended;
    };
    const closeShell = () => {
      const old = shell;
      shell = null;
      old?.sh?.close();
      view("log");
    };
    const openShell = async () => {
      closeShell();
      const mine = shell = { of: name, sh: null, ended: false };
      view("shell"); // the terminal measures the element
      let end = "The shell ended.";
      try {
        const sh = await cluster.shell(mine.of, term);
        if (shell !== mine) { sh.close(); return; }
        mine.sh = sh;
        const code = await sh.exited;
        if (code) end = `The shell ended with exit code ${code}.`;
      } catch (e) {
        end = `The shell ended: ${e.message}`;
      }
      if (shell !== mine) return;
      mine.ended = true;
      if (mine.sh) mine.sh.terminal.write(`\r\n\x1b[2m${end}\x1b[0m\r\n`);
      else term.textContent = end;
      if (!term.hidden) view("shell");
    };
    toLog.addEventListener("click", () => view("log"));
    toShell.addEventListener("click", () => {
      if (!shell) { openShell(); return; }
      view("shell");
      shell.sh?.terminal.focus();
    });
    again.addEventListener("click", openShell);
    // The node runs programs as soon as it is connected, long before it is Ready.
    const offerShell = () => {
      const on = !!cluster?.shell && !!name && nodes().some((n) => n.name === name && n.state === "connected");
      byId("tn-node-switch").hidden = !on && !shell;
      toShell.disabled = !on && !shell;
      again.disabled = !on;
    };

    const drop = () => {
      const old = name;
      name = "";
      closeShell();
      term.replaceChildren();
      offerShell();
      return unjoin(old);
    };

    // verbose: the log gets all lines of the kubelet and containerd.
    const bootNode = async (verbose = false) => {
      const mine = ++turn, current = () => mine === turn;
      const from = performance.now();
      let step = "";
      const seconds = () => Math.round((performance.now() - from) / 1000);
      const say = () => { if (current() && state === "starting") status.textContent = `${step} ${seconds()} s`; };
      log.replaceChildren();
      nodeOutput = "";
      rest = "";
      set("starting");
      const clock = setInterval(say, 1000);
      try {
        await drop();
        if (!up) {
          step = elsewhere ? "This tab joins the cluster first..." : halted ? "The cluster starts first..." : "The control plane boots first...";
          say();
          write(`The node needs the control plane, so ${elsewhere ? "this tab joins it" : "that boots"} first.\n`);
          await boot();
        }
        step = "Downloading and starting the node...";
        say();
        write("Starting the node. The first time, the download of its image comes before its log.\n");
        const node = await cluster.join({
          here: true,
          verbose,
          onProgress: (progress) => { if (current()) imageLoad.on(progress); },
          log: (text) => { if (current()) { step = "Starting the node..."; imageLoad.end(); write(text); } },
        });
        if (!current()) return;
        name = node.name;
        offerShell();
        await node.ready;
        if (current()) set("ready", `${name} is Ready after ${seconds()} s`);
      } catch (e) {
        if (!current()) return;
        write(`\n${e.message}\n`);
        set("failed", broken ? `The cluster did not start: ${why(e)}` : `The node did not start: ${e.message}`);
      } finally {
        clearInterval(clock);
      }
    };
    nodeBoot.addEventListener("click", () => bootNode());
    retry.addEventListener("click", () => bootNode());
    louder.addEventListener("click", () => bootNode(true));
    show.addEventListener("click", showNodes);
    // A pod in the namespaces of the node, with its files in /host.
    // For a release without cluster.shell.
    debug.addEventListener("click", () => {
      // While a command runs, this only goes there: it may be the shell.
      if (!run(`kubectl debug node/${name} -it --image=busybox --profile=sysadmin -- chroot /host bash`)) openView("");
      focusTerminal();
    });
    remove.addEventListener("click", async () => {
      turn++;
      remove.disabled = true;
      await drop();
      remove.disabled = false;
      set("idle");
      nodeBoot.focus();
    });

    stoppers.push(() => {
      turn++;
      name = "";
      closeShell();
      note.hidden = true;
      set("idle");
      offerShell();
    });

    // unjoin and join in the terminal.
    watchers.push(() => {
      const all = nodes().filter((n) => n.here);
      if (state === "ready") {
        const own = all.find((n) => n.name === name);
        if (!own) { turn++; name = ""; closeShell(); set("idle"); }
        else if (["failed", "closed"].includes(own.state)) { turn++; set("failed", `${name} ended${own.error ? `: ${own.error}` : "."}`); }
      }
      offerShell();
      const others = state === "idle" ? all.map((n) => n.name).join(", ") : "";
      note.hidden = !others;
      note.textContent = others && `The terminal started ${others} already. This boots one more node.`;
    });
  }

  /* ---- remote nodes ---- */
  // "join" of the release: another browser, maybe on another device, or a node in Docker. Each has a tab and a view with a
  // card that offers both, and the first one that comes is the node.
  // Nodes that the form did not make, of the terminal, another tab or an earlier
  // visit (keep), get a tab, too.
  const DOTS = { connecting: "starting", lost: "starting", ready: "ready", failed: "failed" };

  const renumber = () => remotes.forEach((r, i) => {
    r.tab.firstChild.data = `Remote Node #${i + 1}`;
    r.tab.dataset.view = `#remote-${i + 1}`;
    r.closable(remotes.length > 1);
  });

  let made = 0;
  const addRemote = (known = null) => {
    const id = ++made;
    const view = byId("tn-remote-template").content.firstElementChild.cloneNode(true);
    const el = (name) => view.querySelector(`[data-el="${name}"]`);
    const tab = document.createElement("button");
    const dot = document.createElement("span");
    Object.assign(tab, { type: "button", id: `tn-tab-remote-${id}`, tabIndex: -1 });
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", `tn-view-remote-${id}`);
    tab.setAttribute("aria-selected", "false");
    dot.className = "tn-dot";
    tab.append("", dot);
    view.id = `tn-view-remote-${id}`;
    view.setAttribute("aria-labelledby", tab.id);
    view.inert = true;
    el("answer-error").id = `tn-answer-error-${id}`;
    el("answer").setAttribute("aria-describedby", `tn-answer-error-${id}`);
    el("virtual").name = el("real").name = `tn-kubelet-${id}`;

    const me = { tab, view, el, name: known?.name ?? "" };
    let state, keep = !!known?.keep;
    let node = null; // of nodes.join
    let turn = 0; // counts the joins: what an earlier one still says is old
    let making = false; // a node that has no name here yet
    let code = null; // the link: { p: of cluster.join, joined: it is this node }
    let kind = "virtual"; // the kubelet of the other browser, or real
    let choosing = 0; // timer: a new link after a choice
    let closable = false;

    const set = (to, text = "") => {
      state = to;
      dot.hidden = !DOTS[to];
      dot.dataset.state = DOTS[to] ?? "";
      tab.title = text;
      for (const part of view.querySelectorAll("[data-show], [data-keep]")) {
        const { show, keep: kind } = part.dataset;
        part.hidden = (show && !show.split(" ").includes(to)) || (kind && kind !== (keep ? "yes" : "no")) || false;
      }
      const status = el("status");
      if (status.textContent !== text) status.textContent = text;
      if (!closable) el("close").hidden = true;
      el("rm").textContent = `docker rm -f tabernetes-${me.name}`;
      el("relay").hidden = true;
    };
    const wrong = (text) => {
      el("answer-error").textContent = text;
      el("answer").setAttribute("aria-invalid", String(!!text));
    };
    // voidCode ends the link: from now on nobody can join with it.
    const voidCode = () => {
      const old = code;
      code = null;
      clearTimeout(choosing);
      old?.p?.close();
      el("url").removeAttribute("href");
      el("copylink").disabled = true;
      el("qr").classList.add("tn-void");
    };
    const closeCode = () => {
      voidCode();
      el("link").hidden = el("or").hidden = true;
    };
    const dropDocker = async () => {
      const old = me.name;
      turn++;
      me.name = "";
      node = null;
      await unjoin(old);
    };
    // drop forgets the node, and removes it from the cluster.
    const drop = () => { closeCode(); return dropDocker(); };

    const codeFailed = (text) => {
      el("code-error").textContent = text;
      el("code-note").hidden = !!text;
      el("code-again").hidden = !text;
      el("copylink").hidden = !!text;
      el("qr").classList.toggle("tn-void", !!text);
    };
    // invite shows a link and its QR code. It is for one device or browser.
    const invite = async () => {
      voidCode();
      const mine = code = { p: null, joined: false };
      const { invited } = await load();
      if (code !== mine || !invited) return;
      codeFailed("");
      el("qr").classList.add("tn-void");
      el("kinds").disabled = false;
      el("link").hidden = el("or").hidden = false;
      try {
        const p = await cluster.join({ remote: true, kubelet: kind, onChange: (c) => { if (code === mine) linkChanged(c); } });
        if (code !== mine) { p.close(); return; }
        mine.p = p;
        const svg = new DOMParser().parseFromString(p.svg, "image/svg+xml").documentElement;
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", "QR code with the link");
        el("qr").replaceChildren(document.importNode(svg, true));
        el("qr").classList.remove("tn-void");
        el("url").href = p.url;
        el("copylink").disabled = false;
      } catch (e) {
        if (code === mine) codeFailed(`There is no link: ${e.message}`);
      }
    };
    // choose takes the other kubelet. The old link ends at once. The new one waits a moment, because
    // each link is a message to the relay, which limits them.
    const choose = (to) => {
      kind = to;
      for (const part of view.querySelectorAll("[data-kind]")) part.hidden = part.dataset.kind !== kind;
      voidCode();
      codeFailed("");
      el("qr").classList.add("tn-void");
      el("status").textContent = "";
      choosing = setTimeout(() => invite().catch(quietly), 400);
    };
    const linkChanged = ({ state: to, name, error }) => {
      el("kinds").disabled = to === "connecting"; // somebody is about to join
      if (to === "joined") {
        if (!code.joined) dropDocker(); // nobody needs the command anymore
        code.joined = true;
        keep = false;
        me.name = name;
        set("ready", kind === "real" ? `${name} joined. It is Ready once its kubelet runs there. Keep its page open.` : `${name} is a node now. Keep its page open and the screen on.`);
      } else if (to === "removed") {
        // unjoin in the terminal: it does not come back.
        drop();
        set("failed", `${name ?? "The node"} was removed from the cluster.`);
      } else if (code.joined) set("lost", error ? `${me.name} ended: ${error}` : kind === "real" ? `${me.name} is gone. When its page is open again, it joins as a new node.` : `${me.name} is gone. It comes back when its page is open again.`);
      else if (to === "refused") codeFailed(`The other browser could not join: ${error}`);
      else if (to === "connecting") el("status").textContent = "Somebody opened the link, connecting...";
      else el("status").textContent = "";
    };

    const where = () => el("where").value;
    // create makes the command for Docker.
    const create = async () => {
      const at = where();
      keep = el("keep").checked;
      const options = { docker: true, keep, publish: at !== "here" };
      if (at === "network") options.advertise = el("ip").value.trim();
      el("command").value = "";
      el("answer").value = "";
      wrong("");
      set("waiting");
      const gone = dropDocker();
      const mine = turn;
      const old = () => mine !== turn;
      await gone;
      if (old() || (at === "network" && !el("ip").reportValidity())) return;
      try {
        making = true;
        const n = await cluster.join(options).finally(() => { making = false; });
        if (old()) { await unjoin(n.name); return; } // removed meanwhile
        node = n;
        me.name = n.name;
        el("command").value = n.command;
        onNodes();
        await n.ready;
        if (!old()) set("ready", `${n.name} is Ready.`);
      } catch (e) {
        if (!old()) { closeCode(); set("failed", `The node did not join: ${e.message}`); }
      }
    };

    // prepare fills the card once the cluster runs.
    me.prepare = () => {
      if (state !== "idle" || !up) return;
      create();
      invite().catch(quietly);
    };
    const boots = async () => {
      set("idle", elsewhere ? "This tab joins the cluster..." : halted ? "The cluster starts..." : "The control plane boots...");
      try { await boot(); } catch (e) { set("failed", `The cluster did not start: ${why(e)}`); return; }
      if (state === "idle") el("status").textContent = "";
      me.prepare();
    };

    const answer = async () => {
      const n = node, mine = turn;
      const line = el("answer").value;
      wrong("");
      set("connecting", `Connecting ${n.name}...`);
      try {
        // Somebody may copy more than the line.
        await n.accept(line.slice(Math.max(0, line.lastIndexOf("accept "))).trim());
      } catch (e) {
        // The node itself failed: create() says it. Else the line was wrong.
        if (mine !== turn || state !== "connecting") return;
        set("waiting");
        wrong(e instanceof TypeError ? `This is not the accept line of ${n.name}. Copy the whole line that starts with "accept".` : `The browser does not take this line: ${e.message}`);
        el("answer").focus();
      }
    };

    const remove = async () => {
      const at = remotes.indexOf(me);
      const shown = tab.ariaSelected === "true";
      const gone = drop();
      if (remotes.length === 1) { set("idle"); if (shown) me.prepare(); }
      else {
        remotes.splice(at, 1);
        tab.remove();
        view.remove();
        renumber();
      }
      if (shown && !remotes.includes(me)) {
        const next = remotes[Math.max(0, at - 1)].tab;
        history.replaceState(null, "", location.pathname + location.search + next.dataset.view);
        showView(next);
        next.focus();
      }
      await gone;
    };

    const actions = {
      remove,
      show: showNodes,
      start: boots,
      code: () => invite().catch(quietly),
      retry: () => { set("idle"); return boots(); },
      paste: () => { el("keep").checked = false; return create(); }, // without the relay
      copy: async (button) => {
        const field = el("command");
        try { await navigator.clipboard.writeText(field.value); } catch { field.select(); document.execCommand("copy"); }
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = "Copy"; }, 2000);
      },
      copylink: async (button) => {
        let done = "Copied";
        try { await navigator.clipboard.writeText(el("url").href); } catch { done = "Not allowed"; }
        button.textContent = done;
        setTimeout(() => { button.textContent = "Copy link"; }, 2000);
      },
    };
    view.addEventListener("click", (e) => {
      const button = e.target.closest("[data-do]");
      if (button) actions[button.dataset.do](button);
    });
    view.addEventListener("submit", (e) => {
      e.preventDefault();
      answer();
    });
    view.addEventListener("change", (e) => {
      const { el: name } = e.target.dataset;
      if (name === "virtual" || name === "real") { choose(name); return; }
      if (name === "where") {
        const network = where() === "network";
        el("address").hidden = !network;
        el("ip").disabled = !network;
      }
      if (state === "waiting" && ["where", "ip", "keep"].includes(name)) create();
    });
    el("ip").disabled = true;

    // The cluster is gone, and the node with it: there is nothing to remove.
    me.reset = () => {
      turn++;
      me.name = "";
      node = null;
      making = keep = false;
      closeCode();
      set("idle");
    };
    me.creating = () => making;
    me.remove = remove;
    me.closable = (yes) => { closable = yes; el("close").hidden = !yes || !["idle", "waiting"].includes(state); };
    me.idle = () => state === "idle";
    me.adopt = (n) => { me.name = n.name; keep = n.keep; set("lost"); me.check(); };
    label(view);
    me.check = () => {
      if (!me.name) return;
      const own = nodes().find((n) => n.name === me.name);
      if (!own) {
        if (state !== "ready" && state !== "lost") return; // create() says it
        if (code?.joined) return; // linkChanged() says it
        const { name } = me;
        const mine = !!node;
        drop();
        if (mine) set("failed", `${name} is not in the cluster anymore.`);
        else remove();
        return;
      }
      const isUp = own.state === "connected";
      if (isUp) { if (!code?.joined) closeCode(); }
      if (code?.joined) return;
      const say = (to, text) => { if (state !== to || el("status").textContent !== text) set(to, text); };
      if (state === "waiting" || state === "connecting") {
        if (isUp) say("connecting", `${me.name} is connected, its kubelet starts...`);
        else if (state === "connecting") say("connecting", keep ? `Waiting for ${me.name}...` : `Connecting ${me.name}...`);
        // Each new try clears the error: show the last one until the node is there.
        const error = own.error && `The page keeps trying, but cannot reach the node through the relay: ${own.error}`;
        if (!keep || isUp) el("relay").hidden = true;
        else if (error) {
          el("relay").hidden = false;
          if (el("relay-error").textContent !== error) el("relay-error").textContent = error;
        }
      } else if (isUp) {
        if (state === "lost") say("ready", `${me.name} is connected.`);
      } else if (!keep && ["failed", "closed"].includes(own.state)) {
        say("failed", `The connection to ${me.name} ended.`);
      } else if (state === "ready" || state === "lost") {
        say("lost", keep ? `${me.name} does not answer yet${own.error ? ` (${own.error})` : ""}. This page keeps trying.` : `The connection to ${me.name} is interrupted.`);
      }
    };

    remotes.push(me);
    byId("tn-tab-docs").before(tab);
    byId("tn-view-docs").before(view);
    renumber();
    if (known) me.adopt(known);
    else set("idle");
    return me;
  };

  addRemote();
  stoppers.push(() => {
    for (const r of remotes) r.reset();
    for (const r of remotes.slice(1)) r.remove();
  });
  const adoptNew = () => {
    if (!up) return;
    // cluster.join tells the name of a new node only after the node is in the list.
    if (remotes.some((r) => r.creating())) return;
    for (const n of nodes()) {
      // A node that the terminal still waits for is its business.
      if (n.here || n.name.startsWith("kubectl-") || !(n.keep || n.state === "connected") || remotes.some((r) => r.name === n.name)) continue;
      const first = remotes.length === 1 && remotes[0].idle() ? remotes[0] : null;
      if (first) first.adopt(n);
      else addRemote(n);
    }
  };
  watchers.push(() => {
    for (const r of [...remotes]) r.check();
    setTimeout(adoptNew, 0); // another browser is in the list before its card knows it
  });
  prepareShown = () => {
    if (!up) return;
    adoptNew(); // the nodes of an earlier visit come first
    remotes.find((r) => !r.view.inert)?.prepare();
  };
  fromAddress(); // #remote-1 is there only now
  byId("tn-remote-add").addEventListener("click", () => {
    const { tab } = addRemote();
    openView(tab.dataset.view);
    tab.focus();
  });

  /* ---- usage ---- */
  // usage() of the release: seconds of CPU time and bytes that only grow, so the
  // load is the difference of two calls. A release without it has no meter.
  const meter = byId("tn-usage");
  const COUNTERS = ["cpu", "received", "sent"];
  const PARTS = ["controlPlane", "pods", "nodes"];
  let last = null; // { at, machines } of the call before
  let asking = false;

  // One value of three digits at most, with its unit: "134 MB", "1.3 GB".
  const bytes = (n) => {
    const units = ["B", "kB", "MB", "GB", "TB"];
    let i = 0;
    while (n >= 999.5 && i < units.length - 1) { n /= 1000; i++; }
    return `${i && n < 9.95 ? n.toFixed(1) : Math.round(n)} ${units[i]}`;
  };
  const show = {
    cpu: (v) => `${Math.round(v * 100)}%`,
    memory: bytes,
    received: (v) => `${bytes(v)}/s`,
    sent: (v) => `${bytes(v)}/s`,
  };
  const KEYS = Object.keys(show);

  // loadOf returns { controlPlane, pods, nodes }, each with cpu (1 is a core),
  // memory (bytes), received and sent (bytes per second). A machine that was not
  // there in the call before, or whose counters went down because it started
  // again, has no load yet.
  const loadOf = (now, at) => {
    const machines = new Map();
    const out = {};
    for (const part of PARTS) {
      const sum = out[part] = { cpu: 0, memory: 0, received: 0, sent: 0 };
      for (const m of [now[part] ?? []].flat()) {
        let key = `${part}/${m.name ?? ""}`;
        while (machines.has(key)) key += "+"; // the same name in another namespace
        machines.set(key, m);
        sum.memory += m.memory;
        const old = last?.machines.get(key);
        if (!old || COUNTERS.some((c) => m[c] < old[c])) continue;
        for (const c of COUNTERS) sum[c] += ((m[c] ?? 0) - (old[c] ?? 0)) / ((at - last.at) / 1000);
      }
    }
    const first = !last;
    last = { at, machines };
    return { parts: out, first };
  };

  // What the browser stores for this origin. It is one number: a pod or a node writes
  // into its memory. Only Chromium tells the parts.
  const estimate = async () => {
    const e = await navigator.storage?.estimate?.().catch(() => null);
    const d = e?.usageDetails;
    return e ? { used: e.usage, available: e.quota, ...(d && { images: d.fileSystem ?? 0, program: d.caches ?? 0, cluster: d.indexedDB ?? 0 }) } : null;
  };
  const showDisk = (disk) => {
    const total = meter.querySelector("[data-disk=total]"), line = meter.querySelector("[data-disk=line]");
    total.parentElement.hidden = line.hidden = !disk;
    if (!disk) return;
    put(total, bytes(disk.used));
    const parts = [["images and volumes", disk.images], ["program", disk.program], ["saved cluster", disk.cluster]].filter(([, v]) => v);
    put(line, `Disk: ${bytes(disk.used)} of ${bytes(disk.available)}${parts.length ? ` (${parts.map(([k, v]) => `${k} ${bytes(v)}`).join(", ")})` : ""}`);
  };

  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  // Without a call before, only the memory is known.
  const text = (key, v, first) => (first && key !== "memory" ? "–" : show[key](v));
  const measure = async () => {
    if (asking || document.hidden || !up || !cluster.usage) return;
    asking = true;
    try {
      let timer;
      const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("no answer")), 10000); });
      const now = await Promise.race([cluster.usage(), late]).finally(() => clearTimeout(timer));
      if (document.hidden || !up) return;
      const { parts, first } = loadOf(now, performance.now());
      for (const key of KEYS) {
        const total = PARTS.reduce((sum, part) => sum + parts[part][key], 0);
        put(meter.querySelector(`[data-total=${key}]`), text(key, total, first));
      }
      for (const part of PARTS) {
        const row = meter.querySelector(`[data-part=${part}]`);
        KEYS.forEach((key, i) => {
          // The network of the control plane: not in every release.
          if (part !== "controlPlane" || i < 2 || now.controlPlane.received !== undefined) put(row.cells[i + 1], text(key, parts[part][key], first));
        });
      }
      put(meter.querySelector("[data-part=pods] th"), now.pods.length ? `Pods (${now.pods.length})` : "Pods");
      put(meter.querySelector("[data-part=nodes] th"), now.nodes.length > 1 ? `Nodes (${now.nodes.length})` : now.nodes[0]?.name ?? "Node");
      showDisk(now.storage === undefined ? await estimate() : now.storage);
      power.hidden = !cluster.shutdown;
      meter.hidden = false;
    } catch {
      // The cluster starts again or is gone: no numbers rather than old ones.
      last = null;
      for (const el of meter.querySelectorAll("[data-total], tbody td")) put(el, "–");
    } finally {
      asking = false;
    }
  };
  setInterval(measure, 2000);

  // Shutdown and Purge, in the last row of the panel.
  const power = byId("tn-power"), split = byId("tn-usage-split");
  const powerButton = (what) => power.querySelector(`[data-power=${what}]`);
  // rest: the two buttons, ask: is it sure, work: it goes down
  const powerRow = (to, text = "") => {
    byId("tn-power-text").textContent = text;
    for (const b of power.querySelectorAll("button")) {
      b.hidden = ["cancel", "purge"].includes(b.dataset.power) !== (to === "ask");
      b.disabled = to === "work";
    }
    split.toggleAttribute("data-open", to !== "rest");
  };
  const stopCluster = async (purge) => {
    powerRow("work", purge ? "Deleting the cluster..." : "Shutting down...");
    try {
      await cluster.shutdown({ purge });
    } catch (e) {
      if (up) powerRow("rest", `It did not stop: ${e.message}`);
    }
  };
  const powers = {
    shutdown: () => stopCluster(false),
    ask: () => { powerRow("ask", "Delete the cluster, files and images?"); powerButton("cancel").focus(); },
    cancel: () => { powerRow("rest"); powerButton("ask").focus(); },
    purge: () => stopCluster(true),
  };
  power.addEventListener("click", (e) => {
    const b = e.target.closest("[data-power]");
    if (b) powers[b.dataset.power]();
  });
  // A click elsewhere is no yes.
  document.addEventListener("pointerdown", (e) => {
    if (!powerButton("purge").hidden && !meter.contains(e.target)) powerRow("rest");
  });
  stoppers.push(() => {
    const here = meter.contains(document.activeElement) || split.hasAttribute("data-open");
    last = null;
    meter.hidden = true;
    powerRow("rest");
    if (here && !byId("tn-view-control").inert) start.focus();
  });
  // What was used while nobody looked is not the load of now.
  document.addEventListener("visibilitychange", () => { if (document.hidden) last = null; else measure(); });
  // Safari does not focus a button that is clicked, and the focus shows the split.
  byId("tn-usage-total").addEventListener("click", (e) => e.currentTarget.focus());
  meter.addEventListener("keydown", (e) => { if (e.key !== "Escape") return;
    if (!powerButton("purge").hidden) powerRow("rest");
    e.target.blur();
  });

  /* ---- full screen ---- */
  const full = byId("tabernetes-fullscreen");
  // Browsers without element full screen (iPhone Safari) get a fixed overlay instead.
  const isFull = () => document.fullscreenElement === wrap || wrap.classList.contains("tabernetes-fs");
  const fullLabel = () => { full.textContent = isFull() ? "Exit full screen" : "Full screen"; };
  full.addEventListener("click", () => {
    if (document.fullscreenElement === wrap) document.exitFullscreen();
    else if (wrap.classList.contains("tabernetes-fs")) wrap.classList.remove("tabernetes-fs");
    else if (wrap.requestFullscreen) {
      const overlay = () => { if (document.fullscreenElement !== wrap) { wrap.classList.add("tabernetes-fs"); fullLabel(); } };
      wrap.requestFullscreen().catch(overlay);
      // Embedded browsers (Electron) may never settle the promise.
      setTimeout(overlay, 500);
    } else wrap.classList.add("tabernetes-fs");
    fullLabel();
    focusTerminal();
  });
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === wrap) wrap.classList.remove("tabernetes-fs");
    fullLabel();
  });
  document.addEventListener("keydown", (e) => {
    // In the VNC screen, Escape belongs to the remote side (the Doom menu).
    if (e.key === "Escape" && wrap.classList.contains("tabernetes-fs") && !e.target.closest?.(".tabernetes-vnc")) { wrap.classList.remove("tabernetes-fs"); fullLabel(); }
  });
})();
