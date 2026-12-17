// Not the app's configuration: the app is apps/trainer, with its own app.json.
// Expo reads this file only when it is started here, at the repository's root,
// where there is no app to serve -- a bundle served from here stops the
// development build on the phone. So it ends at once and says where to go.
console.error('The app is in apps/trainer: run `npm run phone` for the phone, or `npm run web` for the browser.');
process.exit(1);
