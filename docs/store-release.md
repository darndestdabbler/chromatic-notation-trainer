# Putting the trainer in the stores

What the App Store and Google Play ask for, ready to paste, and the steps to
send the first builds to testers: TestFlight for the iPhone and Play's
internal testing for Android. The stores' rules were read on 2026-12-25;
where a form has changed since, the form is right.

- [The store text](#the-store-text)
- [The privacy forms](#the-privacy-forms)
- [The other questions](#the-other-questions)
- [The pictures](#the-pictures)
- [What was tried on the phone](#what-was-tried-on-the-phone)
- [The steps](#the-steps)

## The store text

| Field | App Store | Google Play | Text |
| --- | --- | --- | --- |
| Name | up to 30 characters | up to 30 | Chromatic Notation Trainer |
| Subtitle | up to 30 | not asked | Read, listen, then play |
| Short description | not asked | up to 80 | Learn to read a chromatic notation by playing it on your own instrument. |
| Keywords | up to 100 bytes | not asked | `sight reading,piano,ukulele,mandolin,recorder,sheet music,staff,learn,practice,clairnote` |
| Category | Education, then Music | Education | |
| Privacy address | asked | asked | <https://notationtrainer.darndestdabbler.org/guide/privacy.html> |
| Support address, or website | asked | optional | <https://notationtrainer.darndestdabbler.org/guide/> |
| Price | Free | Free | |

**Full description**, the same for both stores (each takes up to 4,000
characters):

```text
Learn to play from a chromatic notation, on your own instrument.

Ordinary notation has seven places to an octave and writes the other five pitches with sharps and flats. A chromatic notation gives each of the twelve pitches a place of its own on the staff: what you see is the note you play, and the same distance on the staff is always the same distance in sound.

LISTEN, THEN YOUR TURN
The trainer plays you a bar, each note lit as it sounds and its fingering shown on a picture of your instrument. Then it is your turn: the notes light up in the same time, in silence, and you play them. Go on when it feels easy. The bars grow into scales, rhythms and songs.

YOUR INSTRUMENT
Mandolin, piano, soprano recorder or ukulele, each with its own sound, range and fingering. With none at hand, choose Touch and play on the screen: thirty notes laid out as they climb the staff.

NINE NOTATIONS
Choose from nine notation packs, with different staffs and different shapes of notehead, or load one of your own from its web address.

AT YOUR OWN PACE
Play from a quarter of the speed to twice the speed, with a metronome if you want one. With Touch, the music can wait for you on every note.

FOR TEACHERS
Write a program of your own exercises and songs as one text file in ABC notation. Your students open it from the file or from a link.

PRIVATE
No account, no advertising and no tracking. Your settings and your progress stay on your device. The trainer never uses the microphone, so it does not hear or mark your playing.

The exercises and songs are melodies, one note at a time. There are no chords yet.
```

## The privacy forms

The trainer sends nothing about the student to anyone. It asks the network for
something only when the student opens a notation pack or a teacher's program by
its address, and then asks that address for the file and nothing more. The
[privacy page](guide/privacy.md) says the same in full.

**App Store**, *App Privacy*:

| Question | Answer |
| --- | --- |
| Do you or your third-party partners collect data from this app? | No. The page then reads *Data Not Collected*. |

**Google Play**, *Data safety*:

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | No |

Play does not ask for this form while the app is only in internal testing. It
does for every track after it.

These answers hold while the app has no analytics, no crash reports and no
account. Adding any of them changes both forms and the privacy page. Android's
automatic backup is turned off in `apps/trainer/app.json` (`allowBackup`), so
the student's progress is not copied to a Google account either.

## The other questions

| Question | Where | Answer |
| --- | --- | --- |
| Encryption | App Store | Already answered in `apps/trainer/app.json`: none of its own. |
| Sign-in needed to review the app | both | No. Everything opens without an account. |
| Advertising | Google Play | None |
| Age rating | both | No to every question on violence, gambling, user content and the rest. |
| Target age | Google Play | 13 and over. A younger group brings in Play's Families rules; it can be added later. |
| Foreground service | Google Play | Not asked: the app declares none. |
| Content rights | App Store | The sounds are used under the MIT licence, whose notice is on the [privacy and licences page](guide/privacy.md#licences). |

## The pictures

All are in `docs/images/store/`, PNG with no transparency.

| Asked for | By | Size | File |
| --- | --- | --- | --- |
| Icon | App Store | 1024 × 1024 | `apps/trainer/assets/images/icon.png`, sent inside the build |
| Icon | Google Play | 512 × 512 | [`play-icon.png`](images/store/play-icon.png) |
| Feature graphic | Google Play | 1024 × 500 | [`play-feature-graphic.png`](images/store/play-feature-graphic.png) |
| Phone screenshots | Google Play | 1080 × 1920 | the five `play-` files below |
| Large iPhone screenshots | App Store | 1290 × 2796 | the five `large-` files below |
| Medium iPhone screenshots | App Store | 1179 × 2556 | the five `medium-` files below |

The screenshots, in the order to upload them:

| | Google Play | Large iPhone | Medium iPhone | Shows |
| --- | --- | --- | --- | --- |
| 1 | [`play-1-song.png`](images/store/play-1-song.png) | [`large-1-song.png`](images/store/large-1-song.png) | [`medium-1-song.png`](images/store/medium-1-song.png) | A song, with the piano |
| 2 | [`play-2-listen.png`](images/store/play-2-listen.png) | [`large-2-listen.png`](images/store/large-2-listen.png) | [`medium-2-listen.png`](images/store/medium-2-listen.png) | *Listen*, a note lit and its key shown |
| 3 | [`play-3-ukulele.png`](images/store/play-3-ukulele.png) | [`large-3-ukulele.png`](images/store/large-3-ukulele.png) | [`medium-3-ukulele.png`](images/store/medium-3-ukulele.png) | The same song on the ukulele |
| 4 | [`play-4-touch.png`](images/store/play-4-touch.png) | [`large-4-touch.png`](images/store/large-4-touch.png) | [`medium-4-touch.png`](images/store/medium-4-touch.png) | Touch |
| 5 | [`play-5-another-notation.png`](images/store/play-5-another-notation.png) | [`large-5-another-notation.png`](images/store/large-5-another-notation.png) | [`medium-5-another-notation.png`](images/store/medium-5-another-notation.png) | The song in another notation |

Play asks for each side to be 320 to 3,840 pixels and the long side at most 2.3
times the short one, and for at least four at 9:16, as these are, before it may
feature an app. The pictures were taken from the web build in a window of the phone's size. The app is
for the iPhone and not made for the iPad, so no iPad pictures are asked for.

## What was tried on the phone

The release build was made on the project's own machine, with no account, from
session 137's configuration, and installed on the operator's Samsung (SM-G975U,
Android 9). Claude Code, the session's orchestrator, tried it on 2026-12-25,
working the phone over USB.

| Tried | Result |
| --- | --- |
| It starts with no development server, Wi-Fi and mobile data off | Works; the settings and the progress were kept. |
| An exercise plays, network off | *Frère Jacques* ran through *Listen* with the phone's sound output playing. Not confirmed by ear. |
| A program opens from a file, network off | Works: `starter.abc`, with **Open a file**. |
| A program opens from a tapped link, network on | Works: `octaves.abc`, the link sent to the phone as another app sends it, and the trainer chosen under Android's *Open with*. |
| The same link tapped on a web page in Chrome | Chrome saves the file instead. It then opens with **Open a file**, as the [guide](guide/settings.md#a-teachers-program) says. |

The operator then opened `octaves.abc` from its link on the phone, the same day,
and it worked.

**Left for the operator, before session 139**: play an exercise on this build and
hear that it sounds right.

## The steps

Do these after version 1.0.0 is in `apps/trainer/app.json`. Run every command
in `apps/trainer`.

### 1. The accounts

1. **Expo**, free: <https://expo.dev/signup>. Expo's service, EAS, makes the
   builds, so no Mac is needed.
2. **Apple Developer Program**, 99 US dollars a year:
   <https://developer.apple.com/programs/>. Apple may take some days to
   approve it.
3. **Google Play Console**, 25 US dollars once:
   <https://play.google.com/console/signup>. A personal account is also asked
   to confirm an Android phone with the Play Console app.

### 2. Connect the project to Expo

```sh
npm install -g eas-cli
eas login
eas init
```

`eas init` writes the project's id into `app.json`. Commit that change.

### 3. Android, to Play's internal testing

1. In the Play Console, **Create app**, with the name above, as a free app.
2. Make a Google service account key, which lets EAS upload for you, by
   [Expo's guide](https://expo.fyi/creating-google-service-account). Give it to
   EAS with `eas credentials --platform android`. Keep the key's file out of
   this repository.
3. Build. Let EAS make the signing key when it asks:

   ```sh
   eas build --platform android --profile production
   ```

4. Send the build. `eas.json` names the internal testing track:

   ```sh
   eas submit --platform android --profile production
   ```

5. In the Play Console, open **Internal testing**, add the testers' addresses
   and send them the link it gives. If the release is still a draft, roll it
   out there.

To try a build on a phone without the store, `eas build --platform android
--profile preview` gives a package to install directly.

### 4. iPhone, to TestFlight

The trainer has not yet run on an iPhone: this build is its first try there.

1. Build. Sign in with the Apple account when asked, and let EAS make the
   certificate and the profile:

   ```sh
   eas build --platform ios --profile production
   ```

2. Send the build. The first time, EAS makes the app's entry in App Store
   Connect:

   ```sh
   eas submit --platform ios --profile production
   ```

3. In [App Store Connect](https://appstoreconnect.apple.com/), open the app's
   **TestFlight** page. The build appears there once Apple has processed it,
   often in a quarter of an hour. Add yourself as an internal tester and
   install it with the TestFlight app.
4. Try it before going further: it starts with the network off, an exercise
   sounds with the silent switch on, and a program opens from a file and from a
   link pasted on the *Series* tab.

### 5. From testing to the stores

- **Google Play**: fill in the store listing, the pictures and the forms above.
  A personal account made after 13 November 2023 must also run a *closed* test,
  with at least 12 testers for 14 days in a row, before it may ask for
  production. The internal test does not count towards it.
- **App Store**: fill in the text, the pictures and the forms above, choose the
  TestFlight build and send it for review.

Each later build gets its build number from EAS. The version, such as 1.0.1, is
raised in `app.json`.
