# NodeBB New Topics Toggle

A simple enhancement to NodeBB's unread content page that gives users control over what they see: unread topics or unread posts.

By default, NodeBB displays unread topics. This plugin adds a toggle that allows users to switch between two views:

- **Unread Topics** – shows only topics containing unread content that have not previously been read.
- **Unread Posts** – shows all unread posts, including new replies in topics the user has already visited.

## What it changes

The plugin integrates with NodeBB's existing interface and adapts several elements to the selected view:

- Adds a toggle button next to **All Tags**.
- Updates the page title to indicate whether unread topics or unread posts are being displayed.
- Adjusts the unread notification counters to match the active view.
- In the unread topics view, the **Load New Topics** button appears only when genuinely new topics are available.
- Updates the empty-state message accordingly, so users see *No unread posts* when viewing unread posts rather than the default *No unread topics*.

The goal is to make unread content navigation more flexible while keeping the familiar NodeBB interface intact.
