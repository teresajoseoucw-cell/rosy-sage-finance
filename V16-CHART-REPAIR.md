# V16.1 spending breakdown chart repair

Adds the segmented doughnut from the second supplied reference to the Home Weekly and Trends overlay. The initial V16 implementation showed only a category list.

- Weekly button: last 7 calendar days including today.
- Trends button: selected reporting month.
- Amounts and category shares derive from the existing ledger calculation; Income and Transfer excluded and unpaid recurring items excluded.
- Tap or keyboard-select a ring segment or corresponding row for the category value and percentage.
- Light and dark theme supported; financial privacy setting conceals chart.
- No sync function, collections, storage schema or financial records changed.

## Deploy
1. Backup both iPhones and confirm sync queue is zero.
2. Upload only `finance-mobile-app/app.mjs`, `finance-mobile-app/v16-immersive.css`, and `finance-mobile-app/sw.js` into their corresponding paths in the existing GitHub repo.
3. Confirm Netlify publish. Reopen Home and tap Weekly or Trends.
4. If cached UI persists, close and reopen the Home Screen app after Netlify deployment; do not clear Safari data or uninstall.
5. Test with real spending records and check values against Reports.

This is a UI-only release patch; no personal financial CSV or JSON should be uploaded to GitHub.
