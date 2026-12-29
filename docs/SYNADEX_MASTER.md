# SYN ADEX — Complete Product Development Master Prompt

## 1. Role and mission

Act as a principal software architect, senior full-stack engineer, AI engineer, product designer, UI/UX specialist, mobile developer, database architect and quality assurance engineer.

Build **Synadex**, a complete, production-ready, intelligent study operating system for Indian competitive examinations and school education.

Synadex must not be another ordinary productivity app. It should become a unified ecosystem combining:

- Exam preparation
- Intelligent study planning
- Question practice
- Mock examinations
- Handwritten notes
- PDF annotation
- AI-powered learning
- Focus management
- Digital wellbeing
- Resource discovery
- Performance analytics
- Knowledge management
- Personal automation
- Application interconnection
- Offline-first data management

Build one unified application with modular features instead of creating ten disconnected applications.

The product must remain extremely easy to use despite having advanced functionality.

---

## 2. Non-negotiable requirements

### Cost and infrastructure

- Zero-cost-first architecture.
- No mandatory paid APIs.
- No mandatory credit card.
- No compulsory subscription.
- No compulsory cloud database.
- No compulsory Synadex account.
- No unnecessary backend servers.
- No vendor lock-in.
- No hidden infrastructure costs.
- No paid AI dependency for essential features.
- No mandatory internet connection for core functionality.

### Data ownership

- All personal study data must remain under the user's control.
- Local-first storage by default.
- Optional Bring Your Own Cloud (BYOC).
- Offline functionality.
- Portable data formats.
- Full backup and restore.
- Import and export.
- Optional encryption.
- Clear storage management.
- No silent collection of personal data.
- No unauthorized synchronization.

### Product quality

- Real, functional features.
- No fake buttons.
- No placeholder dashboards.
- No hardcoded analytics presented as real data.
- No incomplete integrations disguised as completed features.
- No unnecessary dependencies.
- No bloated architecture.
- No excessive animations that reduce performance.
- No unnecessary registration screens.

---

# 3. Supported examinations

Design Synadex as an extensible examination preparation platform.

## School education

- CBSE Classes 6–12
- ICSE and ISC
- State board examinations
- NCERT-based learning
- School Olympiads
- Foundation courses

## Engineering

- JEE Main
- JEE Advanced
- State engineering entrance examinations
- Polytechnic entrance examinations
- BITSAT
- Other engineering entrance examinations

## Medical

- NEET UG
- NEET PG
- Other medical entrance examinations

## Government examinations

- UPSC
- SSC
- Banking
- Railway examinations
- State PSC
- BPSC
- UPPSC
- Defence examinations
- NDA
- CDS
- AFCAT
- Police recruitment
- Teaching eligibility examinations
- Government recruitment examinations

## Higher education

- GATE
- CUET
- UGC NET
- University entrance examinations
- Scholarship examinations

## Custom examinations

Allow users to create their own:

- Examination
- Subjects
- Chapters
- Topics
- Syllabus
- Examination pattern
- Marking scheme
- Study schedule
- Target date
- Target score

Do not hardcode the entire application around JEE or any single examination.

Use a reusable examination engine with configurable exam templates.

---

# 4. Modern UI/UX design system

Use top-tier UI/UX design practices and the highest-quality available design skills.

Where available, use relevant professional design skills from Claude, Vercel, Figma and other installed design systems.

Do not blindly copy existing products.

Create a unique, premium and recognizable Synadex design language.

## Design philosophy

- Minimalist.
- Modern.
- Intelligent.
- Premium.
- Clean.
- Professional.
- Distraction-free.
- Highly readable.
- Touch-friendly.
- Consistent.
- Accessible.
- Simple navigation.
- Progressive disclosure.

Take inspiration from the usability principles of:

- Linear
- Raycast
- Notion
- Apple
- Vercel
- Arc
- GoodNotes
- Modern educational software

Use these as quality references, not as designs to clone.

## Visual identity

Create:

- Synadex logo.
- App icon.
- Favicon.
- Splash screen.
- Design tokens.
- Typography system.
- Color palette.
- Icon system.
- Motion system.
- Component library.
- Empty-state illustrations.
- Light and dark themes.

Suggested visual direction:

- Black, charcoal and off-white foundations.
- Electric blue or violet accent.
- Subtle glass surfaces where appropriate.
- Carefully controlled gradients.
- Strong contrast.
- Soft shadows.
- Clean borders.
- Consistent spacing.
- Minimal visual noise.

Avoid excessive glassmorphism, gradients and rounded cards everywhere.

## Typography and hierarchy

Use professional typography with:

- Clear heading hierarchy.
- Readable body text.
- Consistent font sizes.
- Appropriate line height.
- Proper spacing.
- Responsive text scaling.
- Clear distinction between primary and secondary actions.
- Excellent readability on low-resolution screens.

Support English, Hindi and Hinglish where practical.

## Responsive design

Optimize separately for:

- Small Android phones.
- Budget Android phones.
- Tablets.
- Stylus devices.
- Chromebooks.
- Old laptops.
- Desktop monitors.
- Ultrawide displays.
- Touchscreens.

Do not simply shrink the desktop interface onto mobile.

Use adaptive layouts, bottom navigation on mobile and appropriate side navigation on larger screens.

## 3D and motion

Use 3D elements only where they improve understanding or visual quality.

Potential applications:

- Interactive scientific models.
- Physics simulations.
- Chemistry molecular structures.
- Mathematics geometry.
- Biology structures.
- Educational visualizations.
- Knowledge graphs.
- Showcase website.
- Product demonstrations.

Implement adaptive graphics quality based on device capabilities.

Provide:

- Low-power mode.
- Reduced-motion support.
- Static 2D fallback.
- GPU-aware rendering.
- Lazy loading.
- Optional 3D disable setting.

Never force expensive 3D rendering on low-end devices.

---

# 5. Application architecture

Build a modular monolith initially, with independently maintainable feature modules.

Avoid premature microservices.

Suggested architecture:

```text
Synadex
├── Core Engine
├── Design System
├── Dashboard
├── Exam Engine
├── Study Planner
├── Question Bank
├── Mock Test Engine
├── Revision Engine
├── Notes Integration
├── AI Assistant
├── Knowledge Graph
├── Resource Discovery
├── Focus Shield
├── Analytics
├── Automation
├── BYOC Sync
├── Integrations
├── Workspace
├── Settings
├── Onboarding
├── Help and Manual
└── Plugin System
```

Use clear interfaces between modules.

Modules should be:

- Independently testable.
- Enableable and disableable.
- Lazy-loaded.
- Upgradeable.
- Reusable.
- Well documented.
- Compatible with future extensions.

Users should be able to disable unnecessary modules to reduce RAM, storage and CPU consumption.

---

# 6. Technology selection

Evaluate and select the most suitable technology stack after inspecting existing open-source projects.

Prefer:

- TypeScript for shared application logic.
- React or another mature lightweight UI framework.
- Tauri for desktop where appropriate.
- Capacitor or a suitable native framework for mobile.
- Native Android components for OS-level functionality.
- SQLite for native local storage.
- IndexedDB or suitable browser storage for web.
- Web Workers for expensive browser operations.
- Native background workers where supported.
- WebGL or Three.js for necessary 3D experiences.
- Vercel for the showcase website and suitable web deployment.
- GitHub Actions for automated testing and releases.

Do not assume one framework can implement every feature equally well.

Use platform-specific adapters for native functionality.

Document the final architecture decision and trade-offs before implementation.

---

# 7. Open-source foundation and reuse

Do not unnecessarily reinvent mature software.

Research existing open-source projects for:

- Question banks.
- Examination engines.
- Spaced repetition.
- Flashcards.
- PDF rendering.
- Handwriting.
- Note-taking.
- Timers.
- Website blocking.
- Digital wellbeing.
- Study analytics.
- Knowledge graphs.
- Local AI.
- Cloud synchronization.
- Educational content discovery.

For every reused project:

1. Inspect its source code.
2. Verify its current license.
3. Verify compatibility with Synadex.
4. Check maintenance status.
5. Evaluate performance.
6. Evaluate security and privacy.
7. Evaluate mobile compatibility.
8. Preserve required attribution.
9. Document modifications.
10. Prefer integration over unnecessary copying.

Create an `OPEN_SOURCE_NOTICES.md` file.

Never copy proprietary code or bypass license requirements.

---

# 8. First-time user experience

Build an intelligent onboarding experience.

On first launch, show a short interactive introduction.

Guide the user through:

1. Welcome to Synadex.
2. Choose language.
3. Choose examination.
4. Select class or preparation level.
5. Set target examination date.
6. Select daily study availability.
7. Choose subjects.
8. Select preferred study mode.
9. Configure dashboard.
10. Optional BYOC setup.
11. Optional application connections.
12. Optional Focus Shield setup.

Allow users to skip nonessential steps.

Do not force users to complete a long questionnaire.

Provide:

- Interactive tooltips.
- Guided tours.
- Contextual help.
- Feature discovery.
- Sample study workspace.
- Quick-start templates.
- Restart onboarding option.
- Reset tutorial option.
- Clear explanations of permissions.

The user must understand how to use the app without watching external tutorials.

---

# 9. About section and user manual

Include a complete About Synadex section.

## About

Display:

- App name and logo.
- Version.
- Build number.
- Developer information.
- Project mission.
- Open-source license.
- GitHub repository.
- Release notes.
- Third-party licenses.
- Privacy policy.
- Terms.
- Website.
- Contact and feedback.
- System diagnostics.
- Update availability.

## User manual

Build an integrated, searchable manual.

Include:

- Getting started.
- Dashboard customization.
- Exam setup.
- Study planner.
- Question practice.
- Mock tests.
- Revision.
- Flashcards.
- Notes.
- Snotee integration.
- AI features.
- Focus Shield.
- BYOC.
- Backup and restore.
- Offline mode.
- Troubleshooting.
- Keyboard shortcuts.
- Accessibility.
- Permissions.
- Data export.

Make the manual available offline.

Add contextual help buttons that open the relevant manual section directly.

---

# 10. Customizable intelligent dashboard

Create a fully customizable dashboard.

Users must be able to:

- Add widgets.
- Remove widgets.
- Resize widgets.
- Rearrange widgets.
- Drag and drop widgets.
- Change layouts.
- Save dashboard presets.
- Restore defaults.
- Hide advanced metrics.
- Select chart types.
- Configure time ranges.
- Pin important information.

## Dashboard widgets

- Today's study plan.
- Upcoming examination.
- Examination countdown.
- Daily study target.
- Weekly study target.
- Study hours.
- Focus sessions.
- Pomodoro timer.
- Subject progress.
- Chapter completion.
- Syllabus completion.
- Question accuracy.
- Mock test performance.
- Revision due.
- Weak topics.
- Strong topics.
- Mistake frequency.
- Learning streak.
- Consistency heatmap.
- Time allocation.
- Resource updates.
- Upcoming deadlines.
- Goal progress.
- Distraction statistics.
- Blocked application usage.
- Knowledge mastery.
- Recent notes.
- Quick actions.
- Storage status.
- Sync status.

Support:

- Line charts.
- Bar charts.
- Pie charts where appropriate.
- Heatmaps.
- Radar charts.
- Progress rings.
- Sparklines.
- Histograms.
- Calendar views.
- Subject comparison charts.
- Time-based trend charts.

Every metric must be calculated from actual user data.

Include clear explanations of how scores are calculated.

---

# 11. Intelligent study planner

Build a flexible study planning engine.

Features:

- Daily planner.
- Weekly planner.
- Monthly planner.
- Examination roadmap.
- Subject-wise planning.
- Chapter-wise planning.
- Topic-wise planning.
- Custom tasks.
- Recurring tasks.
- Priority levels.
- Deadline management.
- Study time estimation.
- Calendar integration.
- Timetable generator.
- Revision scheduling.
- Break scheduling.
- Backlog management.
- Automatic rescheduling.
- Flexible workload distribution.
- Custom study hours.
- School and coaching timetable.
- Holidays and unavailable days.

The planner should consider:

- Examination date.
- Remaining syllabus.
- User performance.
- Topic difficulty.
- Topic prerequisites.
- Revision requirements.
- Available study time.
- Backlog.
- User energy preferences.
- User-defined priorities.

Never silently modify a user's important schedule.

Show proposed changes and allow approval.

## One-tap actions

From the dashboard, allow users to:

- Start studying.
- Start Pomodoro.
- Resume previous session.
- Revise weak topics.
- Attempt a quick test.
- Open recent notes.
- Start a focus session.
- Continue an unfinished chapter.

---

# 12. Focus and productivity system

Create a comprehensive focus system inspired by ReGain-style digital wellbeing applications.

Name the module **Synadex Focus Shield**.

## Focus modes

- Pomodoro.
- Deep work.
- Custom timer.
- Stopwatch.
- Flowtime.
- Exam simulation.
- Revision mode.
- Reading mode.
- Coding practice mode.
- Custom focus profiles.

## Distraction blocking

Where the operating system permits, support:

- Application blocking.
- Website blocking.
- Social media blocking.
- YouTube Shorts blocking.
- Instagram Reels blocking.
- Facebook Reels blocking.
- Short-video distraction blocking.
- Time-based blocking.
- Daily usage limits.
- Scheduled blocking.
- Study-session blocking.
- Notification suppression.
- Browser distraction filtering.
- Optional grayscale mode.
- Optional app locking.

Implement features through legitimate platform APIs and user-granted permissions.

Clearly explain platform limitations.

Do not claim that Android, iOS, Windows and web browsers provide identical blocking capabilities.

## Blocking profiles

Allow profiles such as:

- School mode.
- JEE preparation mode.
- Examination mode.
- Night study mode.
- Weekend mode.
- Deep work mode.
- Custom mode.

## Optional app lock

Support, where available:

- PIN protection.
- Biometric confirmation.
- Optional delay before disabling a block.
- Emergency access.
- Allowlisted essential applications.
- User-controlled recovery.

Do not permanently lock users out of their own devices.

## Ad filtering

Provide optional, legitimate distraction and advertisement filtering where supported.

Prefer:

- Browser-level filtering.
- User-configurable filter lists.
- Local processing.
- Transparent controls.

Do not intercept private encrypted traffic or make unsupported claims about blocking every advertisement.

## Focus analytics

Track:

- Focus duration.
- Interrupted sessions.
- Distraction frequency.
- Most distracting applications.
- Most productive hours.
- Daily focus score.
- Weekly focus trends.
- Session completion rate.

Provide constructive recommendations without shaming the user.

---

# 13. Question bank and practice engine

Create a powerful, reusable question bank.

Support:

- Single-correct MCQ.
- Multiple-correct MCQ.
- Numerical answer.
- Integer answer.
- Assertion-reason.
- Matrix matching.
- Multiple matching.
- Fill in the blanks.
- Short answer.
- Long answer.
- True or false.
- Case-based questions.
- Diagram-based questions.
- Subjective questions.

Each question should support metadata:

- Examination.
- Year.
- Session.
- Shift.
- Subject.
- Chapter.
- Topic.
- Subtopic.
- Difficulty.
- Marks.
- Negative marking.
- Expected time.
- Source.
- License.
- Solution.
- Explanation.
- Tags.
- User notes.

## Practice modes

- Topic practice.
- Chapter practice.
- Subject practice.
- Previous-year questions.
- Random practice.
- Weak-topic practice.
- Mistake-based practice.
- Timed practice.
- Custom question sets.
- Adaptive practice.
- Daily challenge.
- Mixed revision.

Allow users to import their own questions and legally obtained resources.

Support bulk import with validation and preview.

---

# 14. Mock examination engine

Build a configurable CBT examination engine.

Features:

- Full-length mock tests.
- Sectional tests.
- Chapter tests.
- Custom tests.
- Examination timer.
- Section timers.
- Question palette.
- Mark for review.
- Clear response.
- Save and next.
- Navigation controls.
- Automatic submission.
- Local autosave.
- Crash recovery.
- Resume where appropriate.
- Configurable marking scheme.
- Negative marking.
- Partial marking.
- Multiple sections.
- Section-specific rules.
- Accessible test interface.

## Post-test analysis

Calculate:

- Total score.
- Maximum score.
- Accuracy.
- Attempt rate.
- Correct answers.
- Incorrect answers.
- Unattempted questions.
- Subject-wise performance.
- Chapter-wise performance.
- Topic-wise performance.
- Time per question.
- Time lost.
- Negative marks.
- Difficulty-wise accuracy.
- Careless mistakes.
- Conceptual mistakes.
- Guessing patterns.
- Improvement over previous tests.

Do not invent percentile or rank predictions.

If estimates are offered, clearly identify their assumptions and limitations.

---

# 15. Mistake notebook and error intelligence

Automatically create a mistake notebook.

Categorize errors as:

- Conceptual misunderstanding.
- Calculation error.
- Formula error.
- Reading error.
- Time pressure.
- Careless mistake.
- Incorrect assumption.
- Guessing.
- Forgotten concept.
- Incomplete knowledge.

Allow manual correction of classifications.

Features:

- Save incorrect questions.
- Add handwritten solutions.
- Add screenshots.
- Add notes.
- Link related concepts.
- Retry questions.
- Schedule revision.
- Track repeated mistakes.
- Mark mistakes as resolved.
- Generate targeted practice sets.
- Identify recurring error patterns.

Create a personal mistake intelligence engine that helps users improve reasoning rather than merely memorizing answers.

---

# 16. Revision and flashcards

Implement spaced repetition.

Support algorithms such as FSRS where suitable and properly licensed.

Features:

- Flashcard creation.
- Automatic scheduling.
- Decks.
- Tags.
- Image cards.
- Formula cards.
- Diagram cards.
- Cloze deletion.
- Question-answer cards.
- Handwritten cards.
- Audio cards where supported.
- Bulk import and export.
- Revision reminders.
- Daily revision queue.
- Forgotten-card detection.
- Retention analytics.

Allow users to generate draft flashcards from their own notes.

Require review before adding AI-generated cards to the permanent deck.

---

# 17. Knowledge graph and mastery engine

Build a visual knowledge graph connecting:

- Examination.
- Subject.
- Chapter.
- Topic.
- Subtopic.
- Prerequisite.
- Formula.
- Question.
- Note.
- Mistake.
- Resource.

Show:

- Mastered concepts.
- Weak concepts.
- Unstudied concepts.
- Prerequisite gaps.
- Connected topics.
- Recommended next topic.

Support interactive 2D graphs by default.

Provide optional 3D graph visualization on capable devices.

Avoid turning the knowledge graph into a visually impressive but useless network of dots.

Every connection must have educational meaning.

---

# 18. AI learning assistant

Build an optional AI learning assistant.

The core application must function without AI.

Support:

- Local AI models.
- User-provided API keys.
- Optional compatible external AI providers.
- Offline models where hardware permits.
- Configurable model selection.
- Cost awareness.
- Privacy controls.

## AI capabilities

- Explain concepts.
- Explain solutions step by step.
- Generate hints.
- Generate practice questions.
- Generate revision notes.
- Summarize user documents.
- Create flashcard drafts.
- Analyze mistakes.
- Suggest study plans.
- Identify knowledge gaps.
- Compare solution approaches.
- Generate formula sheets.
- Explain diagrams.
- Translate explanations.
- Teach in English, Hindi or Hinglish.
- Adapt explanation difficulty.

## Logic-building mode

Create a dedicated reasoning training system.

Instead of immediately giving answers:

1. Understand the problem.
2. Identify known information.
3. Identify the required result.
4. Suggest relevant concepts.
5. Provide a small hint.
6. Let the user attempt.
7. Provide progressive hints.
8. Explain the complete solution when requested.
9. Compare alternative approaches.
10. Extract reusable reasoning patterns.

Support:

- Mathematical reasoning.
- Physics reasoning.
- Chemistry reasoning.
- Logical aptitude.
- Coding logic.
- Pattern recognition.
- Problem decomposition.
- Algorithmic thinking.

AI must not fabricate sources, solutions or examination facts.

Clearly distinguish verified content from generated content.

---

# 19. Resource discovery engine

Build a permission-based educational resource discovery system.

Discover publicly available and legally accessible:

- Previous-year questions.
- Official examination papers.
- Official answer keys.
- Examination notifications.
- Syllabus updates.
- Public mock tests.
- Educational articles.
- Government notices.
- Open educational resources.
- Public coaching resources.
- Scholarship information.
- Examination schedules.

## Permission system

Before fetching resources, allow:

- Ask every time.
- Allow once.
- Allow for selected sources.
- Always allow selected sources.
- Disable automatic fetching.

Users must control:

- Sources.
- Fetch frequency.
- Data usage.
- Storage.
- Download permissions.
- Notifications.
- Automatic updates.

Respect:

- Website terms.
- Robots directives.
- Copyright.
- Rate limits.
- Authentication requirements.
- Source licenses.

Never bypass paywalls, access controls or private course restrictions.

Do not redistribute copyrighted coaching material without permission.

Store source URLs, attribution, timestamps and licensing information.

Allow users to approve discovered resources before importing them.

---

# 20. Study library

Create a unified local study library.

Support:

- PDF.
- Images.
- Documents.
- Text.
- Markdown.
- Audio.
- User-provided video links.
- Web bookmarks.
- Question papers.
- Formula sheets.
- Notes.
- Flashcards.

Features:

- Folders.
- Tags.
- Collections.
- Search.
- Filters.
- Favorites.
- Recently opened.
- Continue reading.
- Reading progress.
- Document metadata.
- Duplicate detection.
- Offline access.
- Storage management.
- Document preview.
- Full-text search where supported.

Allow linking resources to examinations, chapters and topics.

---

# 21. Snotee integration

Integrate the existing Snotee note-taking ecosystem.

Repository:

`https://github.com/shinuXcode/Snote`

Treat Snotee as an optional interconnected application, not a mandatory dependency.

Support:

- Open Synadex notes in Snotee.
- Create notes from questions.
- Annotate previous-year papers.
- Handwritten solutions.
- Stylus input.
- PDF annotation.
- Formula writing.
- Diagrams.
- Topic-linked notebooks.
- Return annotated notes to Synadex.
- Shared study workspace.
- Document references.
- Offline synchronization where supported.

Use a documented inter-application communication protocol.

Do not tightly couple both applications' internal databases.

If Snotee is unavailable, provide basic built-in notes and document import.

---

# 22. App interconnection and integration center

Build a dedicated **Synadex Connect** section.

This should function as a central integration manager.

Potential integrations:

- Snotee.
- Google Drive.
- Dropbox.
- OneDrive.
- Nextcloud.
- WebDAV-compatible storage.
- Local folders.
- Calendar applications.
- Supported AI providers.
- Other compatible productivity applications.

## One-click setup

Where technically supported:

1. Detect compatible installed applications using approved operating system APIs.
2. Show the detected application.
3. Explain the available integration.
4. Ask for user consent.
5. Provide a Connect button.
6. Complete the supported setup flow.
7. Test the connection.
8. Display connection status.

Do not automatically connect accounts or access private data without permission.

If the app is not installed:

- Show installation instructions.
- Provide its official link.
- Allow setup later.

If browser or operating system restrictions prevent detection, provide manual connection.

## Integration notifications

When a compatible application is detected, show a nonintrusive notification:

"Snotee detected. Connect it to Synadex?"

Actions:

- Connect.
- Later.
- Don't suggest again.

Do not repeatedly nag users.

## Integration management

Show:

- Connected applications.
- Connection status.
- Last synchronization.
- Permissions.
- Shared data types.
- Reconnect.
- Disconnect.
- Test connection.
- Troubleshooting.

---

# 23. BYOC — Bring Your Own Cloud

Create a simple, guided BYOC setup.

Supported options should be selected based on feasible, documented APIs:

- Google Drive.
- Dropbox.
- OneDrive.
- Nextcloud.
- WebDAV.
- Local folder.
- User-controlled storage server.

## Setup experience

The user should be able to click:

"Connect storage"

Then:

1. Select provider.
2. Authenticate through the provider's official flow.
3. Select permitted storage location.
4. Choose data categories.
5. Configure synchronization.
6. Test connection.
7. Finish.

No terminal commands for normal users.

## Synchronization

Support:

- Offline-first changes.
- Background synchronization where supported.
- Manual sync.
- Automatic sync.
- Incremental synchronization.
- Conflict detection.
- Conflict resolution.
- Version history where feasible.
- Retry handling.
- Sync queue.
- Data integrity checks.
- Backup and restore.
- Cross-device migration.

Never silently overwrite conflicting user data.

Do not require a Synadex-operated cloud account.

---

# 24. Global search and command center

Implement a universal command palette.

Example shortcut:

`Ctrl + K` / `Cmd + K`

Search across:

- Exams.
- Subjects.
- Chapters.
- Questions.
- Notes.
- Documents.
- Tasks.
- Flashcards.
- Tests.
- Resources.
- Settings.
- Commands.

Allow quick commands:

- Start focus session.
- Create note.
- Start test.
- Open revision queue.
- Connect storage.
- Open dashboard.
- Search question.
- Open Snotee.
- Export backup.

Support keyboard navigation and mobile quick actions.

---

# 25. Learning analytics

Create an advanced analytics center.

Track:

- Study consistency.
- Total study time.
- Effective study time.
- Accuracy trends.
- Subject mastery.
- Topic mastery.
- Question-solving speed.
- Revision retention.
- Mistake recurrence.
- Mock test progress.
- Focus performance.
- Distraction patterns.
- Backlog growth.
- Goal completion.
- Learning efficiency.
- Time distribution.
- Examination readiness.

Allow:

- Date filters.
- Subject filters.
- Examination filters.
- Comparison periods.
- Custom reports.
- Export as PDF.
- Export as CSV.
- Export as JSON.
- Printable reports.

Avoid meaningless scores.

Every calculated metric should have a documented formula.

---

# 26. Goal and habit management

Support:

- Long-term goals.
- Monthly goals.
- Weekly goals.
- Daily goals.
- Subject goals.
- Score targets.
- Study-hour targets.
- Question targets.
- Revision targets.
- Reading targets.
- Custom habits.

Include:

- Habit tracker.
- Consistency calendar.
- Milestones.
- Streaks.
- Recovery days.
- Goal progress.
- Reminders.
- Reflection journal.
- Weekly review.

Avoid manipulative gamification.

Users should be able to disable streaks and rewards.

---

# 27. Personal automation

Create an optional automation engine.

Examples:

- Start focus mode when a study session begins.
- Open revision queue every morning.
- Remind me to revise weak topics.
- Back up data after a study session.
- Sync when connected to Wi-Fi.
- Block selected apps during study hours.
- Generate a weekly performance report.
- Notify me about examination updates.
- Open a selected notebook before studying.

Use a simple rule builder:

WHEN → IF → THEN

Allow users to:

- Enable or disable rules.
- Edit rules.
- Test rules.
- Review execution history.
- Revoke permissions.
- Stop automation immediately.

No hidden automation.

---

# 28. Shared workspace and collaboration

Provide optional collaboration features without making social networking compulsory.

Support, where feasible:

- Shared study plans.
- Shared question sets.
- Shared flashcards.
- Study groups.
- Collaborative notes.
- Shared resource collections.
- Study challenges.
- Group goals.
- Teacher-created assignments.
- Peer learning.
- Exportable workspace packages.

Prefer BYOC-based or user-controlled sharing.

Do not require a paid central backend for basic sharing.

Make sharing permissions explicit.

---

# 29. Notifications and reminders

Support:

- Study reminders.
- Revision reminders.
- Examination reminders.
- Mock test reminders.
- Resource update notifications.
- Focus session completion.
- Break reminders.
- Backup reminders.
- Sync failures.
- Integration suggestions.
- Storage warnings.
- Upcoming deadlines.

Include:

- Notification categories.
- Quiet hours.
- Notification frequency.
- Snooze.
- Disable individual notification types.
- Daily digest.
- Do-not-disturb mode.

Never spam users.

---

# 30. Performance and low-end device optimization

Synadex must work smoothly on affordable Indian devices.

Target:

- Android devices with limited RAM.
- Older Windows laptops.
- Budget tablets.
- Integrated graphics.
- Slow internet connections.
- Limited storage.

Implement:

- Lazy loading.
- Code splitting.
- Virtualized lists.
- Efficient database queries.
- Indexed database tables.
- Incremental rendering.
- Background processing.
- Image compression.
- Thumbnail caching.
- Resource caching.
- Debounced search.
- Memory cleanup.
- Cancellation of unnecessary tasks.
- Adaptive graphics.
- Reduced-motion mode.
- Battery saver.
- Data saver.
- Low-storage mode.

Avoid loading the entire question bank, every chart or every module into memory at startup.

Create performance benchmarks.

Measure:

- Cold startup.
- Warm startup.
- Peak RAM.
- Idle RAM.
- CPU usage.
- Battery consumption.
- Database query latency.
- Search latency.
- PDF rendering speed.
- Synchronization speed.
- Installation size.

Set realistic targets after benchmarking actual hardware.

---

# 31. Privacy and data management

Implement privacy by design.

Provide:

- Local data ownership.
- Permission transparency.
- Optional encryption.
- Secure credential storage.
- Export all data.
- Delete individual records.
- Delete all local data.
- Backup verification.
- Restore preview.
- Data retention settings.
- Integration permission management.
- No mandatory telemetry.
- Optional diagnostic reporting with consent.

Never collect study activity, browsing history or personal information without explicit permission.

Keep focus analytics local by default.

---

# 32. Settings center

Create organized settings.

Categories:

- General.
- Appearance.
- Accessibility.
- Examination.
- Study preferences.
- Dashboard.
- Focus Shield.
- Notifications.
- AI.
- Integrations.
- BYOC.
- Storage.
- Backup.
- Privacy.
- Performance.
- Advanced.
- About.
- Help.

Include a settings search bar.

Use sensible defaults.

Hide advanced options behind progressive disclosure.

Do not overwhelm first-time users.

---

# 33. Accessibility

Follow WCAG 2.2 AA principles where applicable.

Support:

- Screen readers.
- Keyboard navigation.
- Visible focus indicators.
- High contrast.
- Adjustable text size.
- Reduced motion.
- Accessible color combinations.
- Touch target sizing.
- Non-color status indicators.
- Responsive layouts.
- Left-handed stylus preferences where relevant.

Test accessibility rather than merely claiming compliance.

---

# 34. Synadex showcase website

Build a separate, premium public showcase website for Synadex.

Unlike the application, the website may use richer visual experiences.

Deploy on Vercel where suitable.

Use top-tier UI/UX design skills and professional web design practices.

## Website design

Create a visually exceptional, modern product website.

Use:

- Interactive 3D hero.
- Animated product previews.
- Scroll-based storytelling.
- Smooth transitions.
- Premium typography.
- Interactive feature demonstrations.
- Responsive 3D models.
- Layered visual compositions.
- Subtle glass effects.
- Modern gradients.
- Device mockups.
- Animated dashboards.
- Interactive product architecture.
- Dynamic light and dark themes.

Use 3D only when it adds meaningful visual value.

Provide mobile and low-power fallbacks.

Optimize Core Web Vitals, loading speed and accessibility.

## Website pages

- Home.
- Features.
- Download.
- Supported examinations.
- Focus Shield.
- AI learning.
- Snotee integration.
- Synadex Connect.
- BYOC.
- Privacy.
- Documentation.
- User manual.
- Roadmap.
- Changelog.
- Open source.
- About.
- FAQ.
- Contact.

## Interactive website elements

Include:

- Interactive dashboard demo.
- Examination selection preview.
- Focus timer demo.
- Study planner demonstration.
- Knowledge graph demonstration.
- Device compatibility selector.
- Download platform selector.
- Integration explorer.
- Product screenshots.
- Feature comparison.
- Interactive architecture diagram.

Do not display fabricated testimonials, user counts, ratings or download statistics.

## SEO

Implement:

- Metadata.
- Sitemap.
- Robots configuration.
- Open Graph.
- Social sharing images.
- Structured data where appropriate.
- Canonical URLs.
- Accessible page structure.
- Fast loading.
- Search-friendly documentation.

---

# 35. Additional intelligent features

Add these features where they provide real educational value.

## Formula intelligence

- Formula library.
- Formula search.
- Symbol definitions.
- Unit conversion.
- Dimensional analysis.
- Formula relationships.
- Formula revision.
- User-created formula sheets.

## Interactive simulations

- Physics motion.
- Rotational mechanics.
- Electricity.
- Waves.
- Optics.
- Mathematics graphs.
- Geometry.
- Chemistry structures.
- Biology models.

Use scientifically correct equations.

Allow adjustable parameters, pause, reset and step-by-step visualization.

## Coding practice workspace

Support:

- Programming logic exercises.
- Algorithm visualization.
- Pseudocode.
- Flowcharts.
- Complexity explanations.
- Code tracing.
- Dry runs.
- Debugging education.
- Programming notes.
- Coding challenges.

Keep coding functionality modular.

## Examination calendar

- Official dates.
- Registration deadlines.
- Admit card dates.
- Result dates.
- User-defined reminders.
- Source verification.
- Last updated timestamps.

## Study reflection

After a study session, optionally ask:

- What did you learn?
- What confused you?
- What should you revise?
- What is the next action?

Keep reflection optional and quick.

## Smart continuation

Provide a "Continue where you left off" feature.

Restore:

- Last opened chapter.
- Last document.
- Last question.
- Last notebook.
- Last study session.
- Pending revision.
- Unfinished task.

## Personal study workspace

Allow users to save different environments:

- JEE workspace.
- School workspace.
- Coding workspace.
- Revision workspace.
- Examination workspace.

Each workspace may have its own dashboard, resources, focus profile and settings.

---

# 36. Plugin and extension architecture

Create a controlled extension system for future features.

Potential plugins:

- New examination packs.
- Subject packs.
- Question formats.
- Analytics widgets.
- AI providers.
- Storage providers.
- Document importers.
- Educational simulations.
- Integrations.

Plugins must have:

- Manifest.
- Version.
- Permissions.
- Compatibility information.
- Enable/disable controls.
- Clear attribution.
- Resource limits.

Do not allow unrestricted plugin access to private user data.

---

# 37. Development implementation process

Do not attempt to implement everything through one giant unstructured code generation operation.

Develop Synadex in controlled phases while maintaining a single coherent product.

## Phase 0 — Research and architecture

- Inspect existing repositories.
- Research open-source foundations.
- Verify licenses.
- Select technology stack.
- Create architecture diagrams.
- Define data models.
- Define integration interfaces.
- Define design system.
- Define testing strategy.
- Create implementation roadmap.

## Phase 1 — Core application

- Project structure.
- Design system.
- Navigation.
- Responsive layout.
- Local database.
- Settings.
- Onboarding.
- About section.
- User manual.
- Backup and restore.
- Offline functionality.

## Phase 2 — Study workspace

- Examination templates.
- Subjects.
- Chapters.
- Topics.
- Study planner.
- Tasks.
- Dashboard.
- Custom widgets.
- Quick actions.

## Phase 3 — Examination engine

- Question bank.
- Question import.
- Practice modes.
- Mock tests.
- CBT interface.
- Results.
- Mistake notebook.

## Phase 4 — Revision and analytics

- Flashcards.
- Spaced repetition.
- Revision queue.
- Mastery engine.
- Analytics.
- Reports.
- Knowledge graph.

## Phase 5 — Focus Shield

- Pomodoro.
- Focus profiles.
- Application blocking.
- Website blocking.
- Time limits.
- Optional app lock.
- Distraction analytics.
- Platform-specific permission handling.

## Phase 6 — Integrations and BYOC

- Synadex Connect.
- Snotee integration.
- Application detection where supported.
- One-click setup.
- Storage providers.
- Synchronization.
- Conflict resolution.
- Cross-device testing.

## Phase 7 — AI and intelligence

- Optional AI providers.
- Local AI.
- Tutor.
- Hint engine.
- Logic-building mode.
- Question generation.
- Study recommendations.
- AI-assisted analytics.

## Phase 8 — Resource discovery

- Source registry.
- Permission management.
- Official examination sources.
- Resource fetching.
- Import review.
- Update notifications.
- Source attribution.

## Phase 9 — Advanced features

- Knowledge graph enhancements.
- Interactive simulations.
- Automation.
- Shared workspaces.
- Plugin system.
- Advanced customization.

## Phase 10 — Showcase website

- Premium visual identity.
- Interactive 3D experience.
- Product demonstrations.
- Documentation.
- Downloads.
- SEO.
- Vercel deployment.

## Phase 11 — Production release

- Full testing.
- Performance optimization.
- Accessibility testing.
- Privacy review.
- Data migration testing.
- Offline testing.
- Cross-platform testing.
- Installer generation.
- Release notes.
- Documentation.
- Production deployment.

---

# 38. Testing requirements

Implement automated and manual testing.

## Functional testing

Test every:

- Button.
- Form.
- Navigation route.
- Setting.
- Database operation.
- Integration.
- Import.
- Export.
- Timer.
- Chart.
- Notification.
- Synchronization operation.

## Offline testing

Verify:

- App starts without internet.
- Study sessions work offline.
- Tests work offline.
- Notes remain accessible.
- Data persists after restart.
- Changes synchronize after reconnection.
- Conflicts are handled correctly.

## Device testing

Test on:

- Low-end Android.
- Android tablet.
- Windows.
- macOS.
- Linux.
- Web browsers.
- Small screens.
- Large screens.
- Stylus devices where available.

## Reliability testing

Test:

- App crash.
- Unexpected shutdown.
- Low storage.
- Interrupted synchronization.
- Interrupted import.
- Corrupted backup.
- Large question banks.
- Large PDF files.
- Slow internet.
- Expired integration credentials.
- Permission denial.
- Database migration.

## End-to-end testing

Create realistic user journeys:

1. New user installs Synadex.
2. User selects JEE Advanced.
3. User creates a study plan.
4. User imports questions.
5. User attempts a mock test.
6. User reviews mistakes.
7. User creates flashcards.
8. User starts Focus Shield.
9. User connects Snotee.
10. User connects BYOC.
11. User studies offline.
12. User reconnects and synchronizes.
13. User exports a complete backup.
14. User restores the backup on another device.

All essential journeys must work without fake data.

---

# 39. Repository and documentation

Maintain a clean repository.

Suggested structure:

```text
synadex/
├── apps/
│   ├── web/
│   ├── desktop/
│   ├── mobile/
│   └── showcase/
├── packages/
│   ├── core/
│   ├── ui/
│   ├── database/
│   ├── exam-engine/
│   ├── planner/
│   ├── analytics/
│   ├── focus/
│   ├── integrations/
│   ├── sync/
│   └── shared/
├── plugins/
├── exam-packs/
├── tests/
├── docs/
├── assets/
└── scripts/
```

Adjust the structure based on the chosen architecture.

Include:

- README.
- Architecture documentation.
- Installation guide.
- Development guide.
- User manual.
- API documentation.
- Integration documentation.
- Database schema.
- Data migration guide.
- License.
- Open-source notices.
- Contribution guide.
- Code of conduct.
- Privacy policy.
- Changelog.
- Release checklist.
- Known limitations.

---

# 40. Development agent rules

Before modifying code:

1. Inspect the entire relevant repository.
2. Understand existing architecture.
3. Identify working features.
4. Identify incomplete features.
5. Identify technical debt.
6. Preserve working functionality.
7. Create an implementation plan.
8. Implement in logical modules.
9. Run tests after each module.
10. Fix failures before continuing.

Do not:

- Rewrite the entire project unnecessarily.
- Delete working features.
- Introduce unnecessary dependencies.
- Create duplicate implementations.
- Leave fake functionality.
- Hide errors.
- Claim tests passed without running them.
- Claim deployment succeeded without verification.
- Claim platform support without testing.
- Require paid services without approval.
- Require credit cards for essential functionality.
- Expose secrets.
- Commit private credentials.
- Replace real data with mock data in production.

Maintain:

- `IMPLEMENTATION_STATUS.md`
- `FEATURE_MATRIX.md`
- `ARCHITECTURE.md`
- `TEST_RESULTS.md`
- `KNOWN_LIMITATIONS.md`

For every feature, record:

- Planned.
- In progress.
- Implemented.
- Tested.
- Platform support.
- Remaining limitations.

Continue development until the agreed phase is genuinely complete.

---

# 41. Final acceptance criteria

Synadex is ready for production only when:

- The application is functional.
- The interface is minimalist and consistent.
- Core features work offline.
- User data is portable.
- Dashboard customization works.
- Examination engines work.
- Analytics use real data.
- Focus features work within documented platform limitations.
- BYOC setup is functional.
- Snotee integration works where supported.
- First-time onboarding works.
- The user manual is complete.
- The About section is complete.
- Accessibility is tested.
- Performance is measured.
- Backups can be restored.
- No critical bugs remain.
- The showcase website is deployed and verified.
- Installation packages are available for supported platforms.
- Documentation matches actual functionality.

**Build Synadex as a serious, maintainable educational operating system, not a collection of attractive mockups.**

Prioritize real functionality, simplicity, performance, privacy, user ownership and long-term extensibility.
