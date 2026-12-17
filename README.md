# nodebb-plugin-new-topics-toggle
On /unread adds a toggle button: "New topics" (?filter=new) <-> "New posts" (all).
Also: remembers the chosen mode across visits, and switches per mode the page title, the blue sidebar counter and the "load new ..." alert text.

Install: copy to NodeBB/node_modules (or `npm install ./nodebb-plugin-new-topics-toggle`), activate in ACP > Extend > Plugins, `./nodebb build`, restart.
Other forums: set window.NT_TOGGLE_OVERRIDES = { lang, anchorTexts, siblingRe, i18n } before this script, or edit DEFAULTS in static/lib/client.js.
