# Security

## What the trainer touches

The trainer has no accounts and no server of its own. It:

- **keeps its data on the device**: the settings, the progress, and the
  notation packs and the teacher's program you opened, in the browser's
  storage or the app's, and nowhere else;
- **sends nothing you do or play to anyone**, and never uses the
  microphone;
- **fetches a notation pack or a teacher's program only when you tell it
  to**, from the address you gave or the link you opened.

[The guide's privacy page](https://notationtrainer.darndestdabbler.org/guide/privacy.html)
says the same in full. A pack or a program from someone you do not trust is
read as data: it holds no code for the trainer to run.

## Supported versions

Only the trainer at <https://notationtrainer.darndestdabbler.org/>, which is
built from `main`, and the latest release are fixed.

## Reporting a fault privately

Please do not open a public issue for a security fault. Instead, either:

- use GitHub's private report: on the repository's **Security** tab,
  choose **Report a vulnerability**
  ([direct link](https://github.com/darndestdabbler/chromatic-notation-trainer/security/advisories/new)); or
- write to **darndestdabbler@gmail.com**.

Say what the fault is, where you saw it (the browser or the build, and the
device), and how to reproduce it: a file that shows it, or the steps. You
will have an answer as soon as the maintainer can give one, and the fault is
fixed, and credited if you wish, in the change that closes it.
