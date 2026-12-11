# About Handplot

Handplot (handplot.org) is a free web app made by Ricky Kashyap. It turns a 3D printer into a pen plotter that writes
your text in real-looking handwriting: you type text, pick a handwriting, set your printer and paper, and save a
G-code file that you run on the printer with a pen clamped in a pen holder next to the nozzle. The app is at
handplot.org/app, the guide is at handplot.org, the supported printers are at handplot.org/printers and the pen
holder files are at handplot.org/downloads. It is open source on GitHub (github.com/priencelucifer/handwrite).

# Accounts, saving, cloud saves and sync

There are no accounts and no sign-in. Your text, settings, pen offset, pens, drawings and word edits are saved
automatically in your own web browser on that device (its local storage), so they are still there when you reload or
come back. Clearing the browser's site data removes them. Saved G-code files are ordinary files in your downloads folder.

Yes, settings can sync between devices, with no account or email, like Brave Sync. In the app, the "Sync between
devices" card: press "Turn on sync" to get a sync code (26 letters and digits), then on a phone scan the QR code shown
under it with the camera and press Join, or on any other device open handplot.org/app, type the code under "Have a
code?" and press Join, or open the link from "Copy link" there.
Settings, pen offset, pens, text, the drawing and word edits then stay the same on every device that joined: changes
go up a few seconds after they're made and other devices pick them up when their app tab is opened or shown again.
Everything is encrypted in the browser with the code before it is sent, so the server (Cloudflare) can't read it.
Anyone with the code can see and change the synced settings, so keep it private. "Stop on this device" turns it off
on one device (it keeps its copy); "Delete synced copy" removes it from the server and stops it on every device. If
the code is lost, turn on sync again for a new one. A synced copy that no device has opened for 6 months is deleted
automatically (each device keeps its own copy). Nothing is stored for people who never turn sync on. Sync doesn't
work in the offline copy.

Your text is never uploaded: the handwriting is made on your own computer, so the app works offline once loaded.
There is also an offline copy: download Handwrite-web.zip from the latest release on GitHub
(github.com/priencelucifer/handwrite/releases/latest), unzip it and double-click Handwrite.html.

# Languages

It writes English letters, digits and common symbols, and accented letters such as é, è, ê, à, ç, ï and ñ (the accent
added by hand). Other alphabets and scripts, such as Hindi (Devanagari), Chinese, Japanese, Arabic, Cyrillic or Greek,
and emoji, are skipped: the app lists what it skipped under the text box. The website and the app are in English.

# Cost

Handplot is free: no payment, no subscription, no ads. The pen holder files are free to download and print.

# This chat helper

The "Ask about Handplot" helper answers from Handplot's own guide and pen holder instructions, using Google's
Gemini AI (with Cloudflare's Workers AI as a backup). Questions typed into it are sent to Google (or Cloudflare) to be
answered and Google may use them to improve its products, so don't type personal information. It can
be wrong: check the linked guide section. For anything it can't answer, ask in the Handplot Discord
(discord.gg/knwsvtPMGE).

# Pen holders

Handplot's own pen holder is the two-part holder with no inserts or screws, for the Bambu Lab A1 and the Anycubic
Kobra 2 Neo, in PETG or PLA. The downloads page (handplot.org/downloads) offers only these: pick the printer and the
filament to get the STL, STEP and ready-to-print 3MF files. For other printers, use any pen holder that fits yours
and measure its pen offset with the app's offset test.
