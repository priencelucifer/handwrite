# About Handplot

Handplot (handplot.org) is a free web app made by Ricky Kashyap. It turns a 3D printer into a pen plotter that writes
your text in real-looking handwriting: you type text, pick a handwriting, set your printer and paper, and save a
G-code file that you run on the printer with a pen clamped in a pen holder next to the nozzle. The app is at
handplot.org/app, the guide is at handplot.org, the supported printers are at handplot.org/printers and the pen
holder files are at handplot.org/downloads. It is open source on GitHub (github.com/priencelucifer/handwrite).

# Accounts, saving and cloud saves

There are no accounts and no sign-in, and there is no cloud save or sync. Everything runs in your own web browser:
your text, settings, pens, drawings and word edits are saved automatically in that browser on that device (its local
storage), so they are still there when you reload or come back. They don't move to another browser or computer, and
clearing the browser's site data removes them. There is no settings export; on a new computer, set the printer and
pen offset again. Saved G-code files are ordinary files in your downloads folder.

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

The "Ask about Handplot" helper answers from Handplot's own guide and pen holder instructions, using Cloudflare's
Workers AI. Questions typed into it are sent to Cloudflare to be answered, so don't type personal information. It can
be wrong: check the linked guide section. For anything it can't answer, ask in the Handplot Discord
(discord.gg/knwsvtPMGE).

# Pen holders

Handplot's own pen holder is the two-part holder with no inserts or screws, for the Bambu Lab A1 and the Anycubic
Kobra 2 Neo, in PETG or PLA. The downloads page (handplot.org/downloads) offers only these: pick the printer and the
filament to get the STL, STEP and ready-to-print 3MF files. For other printers, use any pen holder that fits yours
and measure its pen offset with the app's offset test.
