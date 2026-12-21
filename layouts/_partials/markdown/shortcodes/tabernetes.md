{{- /* The Markdown versions get no terminal: it needs the scripts of the HTML page. */ -}}
{{- with .Page.OutputFormats.Get "html" -}}
*The terminal runs on the HTML page: <{{ .Permalink }}>*
{{- end -}}
