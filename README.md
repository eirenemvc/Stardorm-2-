# Stardorm – Dorm management for landlords and dormers
IT 314 Final Project (Track: System Management). Stack: HTML, CSS, vanilla JavaScript, Node.js + Express.

## Run
    npm install
    npm start        # http://localhost:3000

Demo accounts (password `demo123`): landlord `juandelacruz@gmail.com`, dormer `sofiareyes.stardorm@gmail.com`.
Sign-up accepts Gmail, Yahoo, Outlook, iCloud and Proton, plus any school or company email whose domain exists (checked by DNS mail records). Log-in works for any registered account. Inbox ownership is not verified.
Data is stored in a SQLite database file, `stardorm.db` (created on first run). Open it in VS Code with a SQLite extension to view or delete rows. Delete `stardorm.db` to reset. Requires Node 22.13 or newer.

## Features
Landlord: Notify button (Tenants page, Top late payers, or Notify all) sends a payment reminder to dormers with unpaid or overdue bills; it appears in the dormer's Notifications.
Landlord: analytics dashboard (income chart, collection donut, late payers, maintenance stats), dormitory info and rooms, tenant list with joining code and room assignment, bills with payment approvals, maintenance status updates.
Both roles: profile photo (Account page, PNG/JPG up to 2 MB).
Dormer: dashboard with spending chart and allowance forecast, join by code, pay bills with receipt upload, shared expenses with approvals, allowance tracker, maintenance requests.

## Where to edit
| To change | Open |
|---|---|
| Colours, spacing, layout | `public/styles.css` (theme colours are at the top) |
| Icons and building illustration | `public/js/art.js` |
| Landing, login, sign-up | `public/js/public-pages.js` |
| Landlord pages | `public/js/landlord.js` |
| Dormer pages | `public/js/dormer.js` |
| Maintenance, notifications, account, help | `public/js/shared-pages.js` |
| Buttons, cards, charts, pop-ups (shared code) | `public/js/core.js` |
| Sidebar, top bar, page switching | `public/app.js` |

## Roles (fill in for your group of 3)
Developer (backend): ____  |  Developer (frontend): ____  |  Designer / QA / documentation: ____
