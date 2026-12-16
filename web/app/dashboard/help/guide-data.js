// GUIDE-026U: the staff guide, one entry per dashboard menu item (key = menu key in api/app/modules/access/menu.py).
// The Help page shows only the entries of the menus the signed-in person has. Keep each step short: one action.
export const START = [
  { t: "Set your password", d: "Open the link in the SMS from PSF and type a password of 12+ characters twice. The link works once." },
  { t: "Sign in", d: "accounts.psf.org.rw with your PSF e-mail and password. Save the password only on your own device." },
  { t: "Complete your profile", d: "My space → My profile: a passport-style photo (mandatory), phone and a short bio." },
  { t: "Log your work", d: "Work & reports → My work log: one line a day is enough; your monthly report is built from it." },
];

export const GUIDE = {
  "me.overview": { what: "Your start page: today's work, reports waiting for you and quick links.", steps: ["Check the cards at the top for anything waiting for you.", "Use the quick links to jump to your work log or profile."] },
  "me.profile": { what: "Your photo, contacts and bio (name, position and department come from HR).", steps: ["Click the photo to upload a clear passport-style picture (face, plain background).", "Check your phone number and write 2–3 lines about your role.", "Press Save. Wrong name or position? Ask HR."] },
  "me.idcard": { what: "Your PSF employee card with a QR code anyone can check.", steps: ["Open it to see front and back.", "Print / PDF: choose Margins None, Scale 100 %, Background graphics on."] },
  "me.card": { what: "A business card you share by link or QR code.", steps: ["Check the details, then press Share or Download.", "Send the link by WhatsApp or e-mail; it always shows your current details."] },

  "work.log": { what: "What you did each day.", steps: ["Press Add, pick the day and write what you did (a line is enough).", "Attach a file if useful.", "Fill it daily: your monthly report is built from it."] },
  "work.reports": { what: "Your monthly reports, built from your work log.", steps: ["Pick the period: the report is filled from your work log.", "Read it and add your summary.", "Press Submit: your supervisor approves it or sends it back."] },
  "work.review": { what: "Reports your team members submitted to you.", steps: ["Open a report from the Submitted tab.", "Approve it, or send it back with a short comment."] },
  "work.templates": { what: "Report formats for each department.", steps: ["Open a template to change its sections.", "Save: new reports use it, old ones stay as they were."] },
  "work.convert": { what: "Turn Word, Excel or PowerPoint files into PDF on PSF's own server.", steps: ["Drop the file in the box.", "Download the PDF. Files are deleted from the server right after."] },
  "work.guide": { what: "This guide.", steps: ["Search a word in the box above, or open the section of the menu you need."] },

  "content.articles": { what: "News and articles on psf.org.rw.", steps: ["New article: title, cover picture, summary, then the text.", "Save as draft, check with Preview, then Publish.", "Published articles appear on the website within a minute."] },
  "content.events": { what: "Events, exhibitions and forums.", steps: ["New event: title, type (exhibition, forum…), dates, venue, cover.", "Pick the series (e.g. Rubavu Beach Expo) so it joins its page.", "Add contact e-mail and phone, then Publish."] },
  "content.stories": { what: "Success stories of PSF members.", steps: ["New story: member's name, business, photo and the story.", "Ask the member's permission before publishing.", "Publish; tick Featured to show it on the home page."] },
  "content.newsletters": { what: "PSF newsletters (PDF) on the website.", steps: ["New newsletter: title, month, the PDF and a cover picture.", "Any cover size works: the website shows it in the same frame.", "Publish."] },
  "content.galleries": { what: "Photo galleries of activities.", steps: ["New gallery: title, date, short description.", "Drop several photos at once; add captions.", "Set as cover on the best photo, then Publish."] },
  "content.banners": { what: "Big banners on the home page and adverts.", steps: ["Upload a wide picture (1920 × 800 or larger).", "Choose where it shows and the dates, then Activate."] },
  "content.announcements": { what: "The thin bar at the very top of the website.", steps: ["Write one short sentence and an optional link.", "Set start and end dates; only one shows at a time."] },
  "content.posters": { what: "Event posters people can view and download.", steps: ["Pick a template, fill the texts and picture.", "Link it to an event: it shows on that event's page."] },
  "content.partners": { what: "Partner logos on the website.", steps: ["Add the logo (PNG with transparent background), name and link.", "Choose Home page to show it in the logo strip."] },
  "content.clusters": { what: "The five PSF clusters' pages.", steps: ["Press Edit on a cluster.", "Update the text (Markdown: ## heading, - list), cover, website.", "The head comes from Staff: give the person the 'Head of … Cluster' position.", "Add former heads with their dates; the website shows the last 3."] },

  "engage.missions": { what: "Trade missions and their registration forms.", steps: ["New mission: destination, dates, description.", "Application form: build the questions, or paste a Google Form link.", "Open Applications to review who registered."] },
  "engage.connect": { what: "Business connect: requests from businesses to meet partners.", steps: ["Open new requests and assign them.", "Propose a meeting; both sides get a message."] },
  "engage.connect_profiles": { what: "Business profiles used for matching.", steps: ["Check new profiles and approve the real ones."] },
  "engage.connect_meetings": { what: "Planned business meetings.", steps: ["Confirm time and place; mark meetings done after."] },
  "engage.connect_venues": { what: "Rooms and places for meetings.", steps: ["Add a venue with capacity and contact."] },

  "engage.inbox": { what: "Messages from the website contact forms (and e-mail requests for staff).", steps: ["Open New messages one by one.", "Reply, forward to the right department, or mark Done.", "Spam: mark it; the sender is ignored next time."] },
  "engage.feedback": { what: "Questions people asked the website assistant.", steps: ["Open questions the assistant could not answer.", "Write the answer and tick \"Reuse this answer for similar questions\" so the assistant learns it."] },
  "engage.expo_feedback": { what: "Feedback people send from each event page (expos, NBF, GBF, forums), one tab per event.", steps: ["Pick the exhibition tab.", "Read New messages; reply by e-mail or phone if they left contacts.", "Mark Read or Done; add a staff note for colleagues."] },
  "engage.ai_memory": { what: "What the website assistant knows.", steps: ["Add answers to common questions in plain words.", "Try a question in the test box to check the reply.", "After big website changes, refresh its memory (button on the same page)."] },
  "engage.sms": { what: "SMS campaigns to members and staff.", steps: ["Send a test SMS to yourself first.", "New campaign: list of numbers or a group, the message (watch the number of parts).", "Preview, then Send. Results show per number."] },

  "people.staff": { what: "Staff accounts.", steps: ["Add a person: name, phone, e-mail, department, position, role.", "Send the setup link by SMS; they set their own password.", "HR record: contract, public website settings, documents."] },
  "people.hr": { what: "HR figures: headcount, contracts ending, birthdays.", steps: ["Check the alerts at the top each week."] },
  "people.cards": { what: "Employee cards for printing.", steps: ["Search the people, tick them, press Print.", "Card size prints front and back on separate pages."] },
  "people.departments": { what: "PSF departments.", steps: ["Add or rename a department; its people follow."] },
  "people.positions": { what: "Job positions (they decide titles and cluster heads).", steps: ["Add a position with its exact title (e.g. Head of Trade Cluster).", "Give it to the person in Staff."] },

  "insights.views": { what: "How many people visit the website and what they read.", steps: ["Pick 7 days, Days, Weeks or Months.", "Use the tabs: Articles, Pages, Sources & countries."] },
  "insights.audit": { what: "Who changed what in the dashboard.", steps: ["Filter by person, action or date.", "Open a line to see before and after."] },

  "system.health": { what: "Server health, backups and security.", steps: ["Check the tiles: all green is good.", "Backups: the recent ones are listed; when more than 5 weekly backups exist you are asked before old ones are deleted."] },
  "system.access": { what: "Who can open which menu.", steps: ["Pick a role, tick the menus, Save."] },
  "system.roles": { what: "Roles and their privileges.", steps: ["Change privileges carefully: they apply to everyone with that role at once."] },
  "system.console": { what: "Admin shortcuts.", steps: ["Use it for rare tasks: unlock accounts, resend setup links."] },
  "system.rollout": { what: "Open menus step by step.", steps: ["For each menu choose Everyone, Some departments or Hidden.", "It saves on click; super admins always see everything."] },
};

export const FAQ = [
  ["I forgot my password", "Ask PSF IT (super admin or admin). They send you a new link by SMS; nobody else can see your password."],
  ["My account is locked", "After several wrong passwords the account locks for a few minutes. Wait, then try again, or ask PSF IT."],
  ["Someone asks for my password", "Never give it, not even to IT. PSF IT never needs your password to help you."],
  ["A menu I need is missing", "The menu only shows what your role allows. Ask your supervisor; IT can open it for you."],
];
