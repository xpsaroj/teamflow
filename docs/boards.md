# Kanban boards

Open a project and select **Board**. Cards show task priority, due date, labels and assignees. Open the card title to see the full task. Use the toolbar to search or filter by priority, label or overdue status. Each column shows how many tasks match, and columns with more cards can be paged independently.

Drag a card by its handle onto the upper or lower part of another card to place it before or after that card. Drop on the bottom of a column to append. The card’s **Move** control offers buttons to reorder cards or move them to another column using a keyboard or touch screen. The board scrolls horizontally on narrow screens. [dnd-kit accessibility guidance](https://dndkit.com/legacy/guides/accessibility)

Project participants can move tasks. Team admins and project managers who own a project can rename and reorder its five workflow columns. Each column retains its original task status. Archived boards are read-only.

PostgreSQL stores the order by task status and position. Moves use an anchor card to update the full column and preserve the relative order of hidden cards. Column order, task positions and status changes are saved in transactions. A status change also records activity and notifications. If the server rejects a move or the request fails, the UI restores the prior arrangement and offers a refresh.
