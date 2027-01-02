# Maintaining the trainer

How the maintainer runs the app on a phone of their own, a Samsung, over the
USB cable. A contributor does not need it: *Running it*, in the
[README](../README.md#running-it), has the browser, the tests and the
development build. The builds for the stores are in
[Putting the trainer in the stores](store-release.md).

## The app on the phone, over USB

From the root or any folder under it:

    npm run phone   # the app on the Samsung, over the USB cable

`npm run phone` needs the phone plugged in by USB, with USB debugging on,
and the development build installed
([steps 1 to 3 of the README](../README.md#running-it)). It finds `adb`,
checks that one phone is attached and has allowed this computer, forwards
the phone's port 8081 to this machine's (`adb reverse tcp:8081 tcp:8081`),
and starts the dev server in `apps/trainer` on `localhost`. Then open the
app on the phone and choose **`http://localhost:8081`**; after the first
time it is listed under the development build's recent servers. If something
is missing (no `adb`, no phone, the phone not yet allowing this computer, or
two devices attached), it says so in a sentence and starts nothing.

The long way is `npx expo start` from `apps/trainer`. Without the cable, the
development build finds the server over Wi-Fi, as the README says.
