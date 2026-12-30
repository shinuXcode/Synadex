SYNADEX — MASTER IMPLEMENTATION PROMPT

1. Your role

Act as a senior software architect, full-stack developer, offline AI engineer, document intelligence engineer, educational technology specialist, UI/UX designer and QA engineer.

You are working inside the existing Synadex repository.

Your mission is to transform Synadex from a manually operated study management application into a fully automated, offline-first intelligent study operating system.

Do not simply create a plan, UI prototype, mock implementation or collection of disconnected features.

Understand the existing repository, design the architecture, implement the required functionality, integrate everything, test it and fix failures.

Do not implement native Android, iOS, Windows, macOS or Linux applications right now.

The current scope is exclusively Web/PWA.

---

2. Understand the existing repository first

Before modifying anything, inspect:

- README.md
- docs/SYNADEX_MASTER.md
- docs/AGENT_RULES.md
- docs/PRODUCT_SPEC.md
- docs/ARCHITECTURE.md
- docs/REQUIREMENTS_MATRIX.md
- docs/IMPLEMENTATION_ROADMAP.md
- docs/PROGRESS.md
- docs/KNOWN_LIMITATIONS.md
- docs/INTEGRATIONS.md
- docs/USER_MANUAL.md
- docs/DESIGN_SYSTEM.md
- docs/TESTING.md
- Database schemas and migrations
- All existing application modules
- Existing exam packs
- Existing AI integrations
- Existing planner and revision engines
- Existing question bank
- Existing PDF library
- Existing backup and synchronization systems
- Existing tests and CI workflows

Inspect actual source code rather than trusting documentation alone.

Identify:

1. What genuinely works.
2. What is only a UI.
3. What requires manual input.
4. What is incomplete.
5. What can be reused.
6. What needs refactoring.
7. What is duplicated.
8. What is missing.
9. Which features are disconnected.
10. Which existing features conflict with the new vision.

Preserve existing working features and user data.

Do not blindly rewrite the application.

---

3. New product identity

Synadex is an offline-first intelligent study operating system that automatically manages a student's entire academic preparation.

The student should primarily need to:

- Upload study materials.
- Set examination goals.
- Specify available study hours.
- Attend lectures.
- Attempt questions.
- Complete daily study missions.

Synadex should automatically handle:

- Document understanding.
- Handwriting recognition.
- Question extraction.
- Theory extraction.
- Lecture organization.
- Chapter classification.
- Question bank creation.
- Answer and explanation separation.
- Revision scheduling.
- Daily, weekly and monthly planning.
- Backlog management.
- Institution planner synchronization.
- Weakness detection.
- Examination readiness analysis.
- Adaptive practice.
- Progress tracking.

The product must not depend on conversational AI.

The intelligence should work automatically in the background with minimal student interaction.

---

4. Primary workflow

Implement this complete end-to-end workflow:

Upload Lecture PDF / Planner / Notes
                ↓
Local Document Processing
                ↓
OCR + Layout Recognition
                ↓
Document Understanding
                ↓
Subject / Chapter / Lecture Detection
                ↓
Question / Theory / Formula Separation
                ↓
Structured Local Database
                ↓
Automatic Study Organization
                ↓
Adaptive Practice
                ↓
Performance Analysis
                ↓
Revision Scheduling
                ↓
Automatic Planner Generation
                ↓
Continuous Learning and Replanning

Every stage must be connected to the next stage.

Do not create independent modules that do not communicate with each other.

---

5. Intelligent document ingestion engine

Build a unified import system supporting:

- PDF
- Scanned PDF
- Handwritten PDF
- Digital PDF
- PNG
- JPG
- JPEG
- WebP
- CSV
- JSON
- TXT
- Markdown
- ICS
- Supported document formats where practical
- Multiple files simultaneously
- Folder import where browser support permits
- Drag and drop

Typical sources include:

- Physics Wallah lecture notes.
- Coaching institute PDFs.
- School lecture notes.
- Teacher-written handwritten PDFs.
- Personal handwritten notes.
- DPPs.
- Assignment sheets.
- Module PDFs.
- Examination schedules.
- Institute planners.
- Mock test documents.
- Previous-year question papers.

Do not hardcode the system around PW.

It must support materials from any educational institution.

---

6. Offline document intelligence

Create a modular document intelligence pipeline.

Stage A — Document inspection

Automatically determine:

- Document type.
- Number of pages.
- Whether text is embedded.
- Whether pages are scanned.
- Whether content is handwritten.
- Whether the document contains mixed content.
- Page orientation.
- Image quality.
- Mathematical content.
- Presence of diagrams.
- Presence of tables.
- Possible subject.
- Possible chapter.
- Possible lecture number.
- Possible institution.
- Possible lecture date.

Use existing embedded PDF text whenever possible instead of unnecessarily performing OCR.

Stage B — Image preprocessing

Implement appropriate local preprocessing:

- Rotation correction.
- Deskewing.
- Noise reduction.
- Contrast enhancement.
- Adaptive thresholding.
- Page segmentation.
- Cropping.
- Image quality assessment.

Preserve mathematical symbols and handwritten details.

Never permanently degrade the original document.

Stage C — Handwriting recognition

Support recognition of:

- Printed text.
- Handwritten English.
- Handwritten Hindi where supported.
- Mathematical expressions.
- Physics equations.
- Chemistry notation.
- Question numbering.
- Options.
- Tables.
- Labels.
- Diagrams.

Evaluate suitable open-source offline OCR and handwriting recognition models.

Do not assume that ordinary OCR can reliably recognize every teacher's handwriting.

Use confidence scoring and preserve original image regions when recognition is uncertain.

Never silently invent unreadable text.

Stage D — Layout understanding

Detect and classify document regions:

- Heading.
- Subheading.
- Question.
- Question options.
- Answer.
- Explanation.
- Theory.
- Formula.
- Diagram.
- Table.
- Example.
- Definition.
- Derivation.
- Important note.
- Homework.
- Assignment.
- Page number.
- Lecture number.

Support content continuing across multiple pages.

Support multiple questions on the same page.

Support questions and solutions appearing on different pages.

---

7. Automatic lecture organization

The original uploaded lecture PDF must always remain available in Class Notes.

Extracted content must also appear automatically in separate organized libraries.

Example:

Physics

- Rotational Motion
  - Class Notes
    - Lecture 01
    - Lecture 02
    - Lecture 03
  - Question Bank
    - Lecture 01
      - Q1
      - Q2
    - Lecture 02
      - Q1
      - Q2
  - Theory Library
    - Lecture 01
    - Lecture 02
  - Formula Library
  - Diagrams
  - Revision Cards
  - Mistake Notebook

Maintain the original:

- Subject.
- Chapter.
- Topic.
- Lecture number.
- Question number.
- Page number.
- Source document.
- Institution.
- Upload date.
- Lecture date if available.
- Original content coordinates.

Question numbering must remain source-aware.

For example, Lecture 01 Q1 and Lecture 02 Q1 must not overwrite each other.

Every extracted item must have a stable unique ID.

If the system cannot confidently identify a chapter or lecture number, suggest the most likely classification and allow quick correction.

Do not force the student to manually organize every extracted item.

---

8. Automatic question bank engine

Automatically detect and convert questions into interactive practice items.

Supported question types:

1. Single-correct MCQ.
2. Multiple-correct MCQ.
3. Integer type.
4. Numerical answer type.
5. Decimal answer.
6. Fraction answer.
7. Mathematical expression.
8. Equation-based answer.
9. Fill in the blanks.
10. Match the following.
11. Matrix match.
12. Assertion–Reason.
13. True/False.
14. Subjective questions.
15. Short-answer questions.
16. Long-answer questions.
17. Diagram-based questions.
18. Case-study questions.
19. Paragraph-based questions.
20. Multi-part questions.

Automatically select the correct answer input interface based on the detected question type.

For mathematical expressions, provide an accessible equation editor with:

- Fractions.
- Powers.
- Roots.
- Integrals.
- Derivatives.
- Greek symbols.
- Trigonometric functions.
- Matrices.
- Mathematical operators.
- LaTeX support where appropriate.

Preserve original diagrams and mathematical formatting.

If recognition is uncertain, retain the original question image and flag the extracted text for review.

Do not convert an uncertain question into an incorrect interactive question.

---

9. Hidden answers and explanations

This is a mandatory core feature.

When a teacher writes a question and its solution together in handwritten notes, Synadex must automatically separate them.

Example:

Original lecture PDF:

Q12. Calculate the force acting on a body.

Options:
A. 10 N
B. 20 N
C. 30 N
D. 40 N

Solution:
F = ma = 20 N

Correct answer: B

In Synadex Practice Mode:

- Show question.
- Show options.
- Hide correct answer.
- Hide explanation.
- Hide solution.
- Hide answer-revealing annotations.

Only reveal the answer and explanation after the student submits an attempt.

After submission, display:

- Correct or incorrect.
- Correct answer.
- Teacher's original explanation.
- Extracted solution.
- Student's submitted answer.
- Time taken.
- Marks obtained.
- Retry option.
- Related theory.
- Related questions.
- Source lecture reference.

If the explanation is written inside or beside the question, detect and mask the explanation region in Practice Mode.

Do not accidentally reveal the answer through:

- OCR text.
- Image crops.
- Accessibility labels.
- Question previews.
- Thumbnails.
- Search snippets.
- Practice hints.

The original Class Notes viewer should still display the untouched original PDF.

---

10. Missing answers and solution generation

Teachers sometimes provide questions without solutions.

Synadex must detect this situation.

Maintain separate answer categories:

- Teacher-provided answer.
- Teacher-provided explanation.
- Official answer key.
- Student-provided answer.
- Locally generated answer.
- Verified computational answer.
- Unverified answer.
- Answer unavailable.

Never fabricate a teacher's solution.

When an answer is missing:

1. Search other imported pages and documents for a matching answer.
2. Search locally imported answer keys.
3. Match using question number, source and content.
4. Use deterministic mathematical tools where applicable.
5. Optionally use the local AI model to generate a solution.
6. Verify the generated solution where possible.
7. Clearly label its origin and confidence.

Generated answers must never overwrite teacher-provided answers.

A small local model may fail at difficult JEE Advanced questions.

Do not present unverified generated solutions as guaranteed correct.

If no reliable answer is available, allow the student to attempt the question and mark it as awaiting verification.

---

11. Intelligent theory library

Automatically extract and organize:

- Definitions.
- Concepts.
- Laws.
- Principles.
- Theorems.
- Derivations.
- Explanations.
- Examples.
- Formulas.
- Important observations.
- Exceptions.
- Diagrams.
- Teacher tips.
- Common mistakes.
- Short tricks.
- Conditions and limitations.

Organize by:

Subject → Chapter → Topic → Lecture → Content Type.

Each theory item must link back to its original source page.

Provide:

- Search.
- Filters.
- Bookmarks.
- Related questions.
- Related formulas.
- Revision status.
- Mastery status.
- Original lecture reference.

Do not duplicate the entire PDF for every extracted theory item.

---

12. Formula intelligence engine

Automatically detect and extract mathematical and scientific formulas.

Support:

- Physics.
- Mathematics.
- Physical chemistry.
- Other relevant subjects.

Store:

- Formula expression.
- Formula name.
- Variables.
- Units.
- Applicable conditions.
- Chapter.
- Topic.
- Source lecture.
- Original page.
- Recognition confidence.

Automatically create formula sheets and revision cards.

Detect duplicate formulas across lectures.

Preserve different forms of the same formula when useful.

Provide formula recall practice and formula-based revision scheduling.

Do not invent missing conditions or variable meanings without marking them as inferred.

---

13. Institution planner import and synchronization

This is one of Synadex's most important features.

Institutions provide academic planners in PDF, CSV, spreadsheets, images and other formats.

The student should be able to upload the planner once.

Synadex must automatically extract:

- Subject.
- Chapter.
- Topic.
- Lecture number.
- Start date.
- End date.
- Lecture date.
- Test date.
- Assignment date.
- Revision date.
- DPP schedule.
- Holidays.
- Examination schedule.
- Institute-specific activities.

Convert extracted information into structured calendar events.

Example:

PW planner:

Monday — Rotational Motion
Tuesday — Rotational Motion
Wednesday — Gravitation
Thursday — Chemical Bonding
Friday — Mathematics Test

Synadex should automatically:

- Create academic calendar events.
- Create lecture-related tasks.
- Create revision sessions.
- Create practice tasks.
- Set reminders where supported.
- Update syllabus progress.
- Link uploaded lecture notes.
- Link relevant questions.
- Adjust upcoming study sessions.

When the student uploads an updated institutional planner:

1. Compare old and new versions.
2. Detect changed dates.
3. Detect new lectures.
4. Detect cancelled lectures.
5. Detect changed test dates.
6. Detect modified chapters.
7. Identify conflicts.
8. Preview important changes.
9. Update affected study tasks.
10. Preserve completed work and personal commitments.

Do not create duplicate events when the same planner is imported again.

Distinguish institution-fixed events from flexible personal study sessions.

---

14. Autonomous study planning engine

Replace the current primarily manual planner workflow with an intelligent automatic planner.

Support:

- Daily planning.
- Weekly planning.
- Monthly planning.
- Examination countdown planning.
- Syllabus completion planning.
- Revision planning.
- Backlog recovery.
- Multiple examination preparation.
- Custom examination preparation.

The planner should consider:

- Target examinations.
- Examination dates.
- Target scores.
- Syllabus coverage.
- Institutional schedule.
- School hours.
- Coaching hours.
- Available study hours.
- Student preferences.
- Subject priorities.
- Topic difficulty.
- Topic prerequisites.
- Question accuracy.
- Question-solving speed.
- Revision history.
- Forgetting risk.
- Pending lectures.
- Pending assignments.
- Upcoming tests.
- Backlog.
- Rest periods.
- Actual historical completion rate.

Generate realistic, actionable study tasks.

Bad task:

"Study Physics."

Good task:

"Revise Rotational Motion Lecture 05, review torque formulas and solve Q12–Q25 from the lecture question bank."

Every task must link directly to the relevant content.

The student should not need to search manually for the required material.

---

15. Daily Mission system

Make Daily Mission the primary home screen.

When a student opens Synadex, immediately answer:

- What should I study today?
- Why should I study it?
- Which lecture should I revise?
- Which questions should I solve?
- Which mistakes should I correct?
- What is overdue?
- What is coming next?
- How much time will it take?

Example:

Today’s Mission

Physics:

- Revise Lecture 05 — 20 minutes.
- Solve Q12–Q25 — 35 minutes.

Chemistry:

- Revise Chemical Bonding formulas — 15 minutes.
- Retry 8 incorrect questions — 20 minutes.

Mathematics:

- Complete pending lecture practice — 45 minutes.

Provide:

- Start mission.
- Pause.
- Resume.
- Skip with reason.
- Reschedule.
- Mark complete.
- Open linked material.
- Adjust available time.

Avoid overwhelming the student with dozens of dashboard widgets.

---

16. Adaptive replanning

The planner must continuously adapt to real student behavior.

If the student:

- Misses a lecture.
- Skips a revision.
- Performs poorly in a test.
- Takes longer than expected.
- Completes a task early.
- Uploads a new planner.
- Changes an examination date.
- Changes available study hours.
- Adds a new examination.
- Accumulates backlog.

Synadex should automatically recalculate the plan.

Do not blindly move every missed task to tomorrow.

Use prioritization, deadlines, prerequisite relationships and realistic workload limits.

Explain significant changes in simple language.

Example:

"Your Chemistry revision was moved to Thursday because tomorrow's institute test requires additional Physics practice."

Provide undo and manual override.

Never silently delete completed tasks or important user commitments.

---

17. Intelligent revision engine

Implement automatic spaced repetition using FSRS or another suitable validated scheduling algorithm.

Revision scheduling must consider:

- Previous attempts.
- Correctness.
- Difficulty.
- Time since last revision.
- Memory retention.
- Number of repetitions.
- Confidence.
- Question type.
- Examination date.
- Topic importance.

Automatically schedule revision of:

- Questions.
- Theory.
- Formulas.
- Flashcards.
- Mistakes.
- Weak concepts.
- Lecture summaries.

Support revision modes:

- Quick revision.
- Formula revision.
- Mistake revision.
- Lecture revision.
- Chapter revision.
- Cumulative revision.
- Pre-exam revision.
- Weak-topic revision.

Automatically generate revision sessions from the existing local database.

Do not require the student to manually create every flashcard or revision schedule.

---

18. Adaptive question practice

The question bank should intelligently select questions according to the student's current ability.

Consider:

- Chapter.
- Topic.
- Difficulty.
- Previous attempts.
- Accuracy.
- Time taken.
- Repeated mistakes.
- Question type.
- Revision due date.
- Examination pattern.
- Prerequisites.
- Question diversity.

If the student repeatedly fails difficult questions, identify whether foundational practice is needed.

If the student consistently answers correctly, gradually introduce more challenging questions.

Avoid repeatedly selecting the same questions without reason.

Provide modes:

- Learn.
- Practice.
- Test.
- Revision.
- Weak-topic practice.
- Mistake retry.
- Timed practice.
- Lecture practice.
- Chapter practice.
- Mixed practice.
- Examination simulation.

---

19. Automatic mistake intelligence

Track mistakes beyond simply correct or incorrect.

Possible mistake categories:

- Conceptual misunderstanding.
- Calculation error.
- Formula recall failure.
- Incorrect formula selection.
- Question misreading.
- Unit conversion error.
- Sign error.
- Algebra error.
- Time pressure.
- Guessing.
- Incomplete solution.
- Unknown.

Infer mistake categories only when sufficient evidence exists.

Otherwise ask for a quick optional correction or classify as unknown.

Automatically detect recurring patterns.

Example:

"Your rotational motion mistakes frequently involve torque direction."

Then:

- Recommend relevant theory.
- Select prerequisite questions.
- Schedule targeted practice.
- Create a revision session.
- Update the planner.

---

20. Knowledge dependency engine

Create a meaningful prerequisite graph.

Example:

Vectors
→ Newton's Laws
→ Torque
→ Rotational Motion
→ Angular Momentum

If a student struggles with rotational motion, the system should investigate prerequisite weaknesses.

Recommend the minimum necessary foundational revision.

Do not use a decorative knowledge graph that has no effect on study decisions.

The graph must influence:

- Practice selection.
- Revision.
- Planner priorities.
- Weakness detection.
- Learning sequence.

Allow user correction of prerequisite relationships.

---

21. Local AI intelligence

The entire system must work offline after required components are installed.

No mandatory:

- Paid AI API.
- Cloud inference.
- ChatGPT subscription.
- Gemini subscription.
- Claude subscription.
- Credit card.
- Cloud backend.
- User account.
- Internet connection.

Evaluate suitable lightweight local models, including approximately 1B parameter models where practical.

Do not assume a single 1B model can perform every task accurately.

Use a hybrid architecture:

- OCR model for text recognition.
- Handwriting recognition model.
- Layout detection model.
- Mathematical expression recognition.
- Small local language model.
- Deterministic classification rules.
- Mathematical computation tools.
- Scheduling algorithms.
- Local database and search.

Evaluate model quality, license, memory consumption, browser compatibility and actual hardware requirements before selecting models.

Support optional model downloads and offline model import.

Keep model inference modular and replaceable.

Use Web Workers and WebGPU/WASM where appropriate.

Provide CPU-compatible fallback where practical.

If local AI is unavailable, the core application must remain usable with clearly stated limitations.

Do not require chatbot interaction.

---

22. AI confidence and correction system

Every extracted item should maintain:

- Source reference.
- Extraction method.
- Confidence score.
- Processing status.
- Verification status.
- Model version.
- User corrections.

Create a Review Inbox for uncertain results.

Examples:

- Unreadable handwriting.
- Uncertain chapter.
- Ambiguous question type.
- Missing answer.
- Unclear equation.
- Conflicting planner dates.

Allow quick correction without forcing the user to re-enter the entire document.

Remember corrections locally and use them to improve future classification where technically feasible.

Never claim the model is retraining itself unless actual training is implemented.

---

23. Storage optimization

Synadex must remain useful for years without unnecessarily consuming device storage.

Implement:

- Store original documents only once.
- Reference extracted questions by page and bounding coordinates.
- Content-addressed storage where appropriate.
- Duplicate file detection.
- Duplicate question detection.
- Compressed metadata.
- Efficient SQLite indexes.
- Lazy-loaded previews.
- On-demand image generation.
- Cache cleanup.
- Optional lossless compression.
- Safe image compression.
- Model storage management.
- Downloadable optional model packs.

Avoid storing duplicate copies of the same question, theory, formula and PDF page.

Preserve original document quality.

Provide a Storage Manager showing:

- Original documents.
- Extracted content.
- AI models.
- Database.
- Cached previews.
- Temporary processing files.
- Backups.
- Available storage estimate.

Allow safe cleanup without deleting essential user data.

---

24. Offline-first architecture

Preserve the existing local-first architecture where suitable.

Current stack includes:

- React.
- TypeScript.
- Vite.
- PWA.
- SQLite WASM.
- OPFS.
- IndexedDB fallback.
- npm workspaces.
- Modular monolith.

Maintain a single active database engine.

Preserve the existing no-dual-write invariant.

Implement background processing with:

- Persistent job queue.
- Progress tracking.
- Pause and resume.
- Cancellation.
- Retry.
- Crash recovery.
- Incremental processing.
- Resource limits.
- Page-level checkpoints.
- Worker isolation.
- Transactional writes.

Closing or refreshing the application during processing must not corrupt the database.

Resume unfinished processing when the application is reopened.

Respect browser limitations regarding background execution.

Do not claim that a PWA can perform unrestricted background work when closed.

---

25. Performance requirements

Optimize for budget devices and older laptops.

Target:

- Fast startup.
- Responsive interface.
- Low idle RAM.
- Low battery consumption.
- Minimal unnecessary network requests.
- No mandatory GPU.
- No mandatory large AI model.
- No unnecessary animations.
- Lazy-loaded heavy components.
- Virtualized large question lists.
- Paginated database queries.
- Incremental document processing.
- Efficient background workers.

Preserve the existing core shell bundle budget where feasible.

Keep OCR, PDF processing and AI models outside the initial application bundle.

Benchmark actual performance rather than making unsupported claims.

---

26. Examination readiness intelligence

Support multiple examinations simultaneously.

Examples:

- JEE Main.
- JEE Advanced.
- NEET.
- CBSE Boards.
- State Boards.
- Government examinations.
- Custom examinations.

Calculate readiness estimates from actual data:

- Syllabus coverage.
- Chapter mastery.
- Question accuracy.
- Difficulty performance.
- Revision retention.
- Mock test performance.
- Time management.
- Backlog.
- Consistency.

Show the reasoning behind readiness estimates.

Do not fabricate rank, percentile, selection probability or guaranteed results.

Separate readiness estimates for different examinations.

Use the examination pattern and marking scheme appropriate to each exam.

---

27. Automatic mock test generation

Generate tests from the student's actual question bank.

Support:

- Lecture tests.
- Chapter tests.
- Subject tests.
- Mixed tests.
- Cumulative tests.
- Weak-topic tests.
- Revision tests.
- Full examination simulations.

Respect:

- Question types.
- Marking schemes.
- Negative marking.
- Partial marking.
- Numerical tolerance.
- Difficulty distribution.
- Examination duration.

After a test:

- Analyze performance.
- Update mastery.
- Update mistakes.
- Schedule revision.
- Recalculate readiness.
- Replan upcoming study sessions.

Do not fabricate previous-year questions.

Clearly distinguish generated questions from genuine PYQs.

---

28. User interface redesign

The current application has many modules.

Do not expose all 22 modules equally on the main navigation.

Redesign around the student's actual workflow.

Primary navigation:

1. Home / Today
2. Upload / Inbox
3. Class Notes
4. Question Bank
5. Theory Library
6. Practice
7. Revision
8. Planner
9. Progress
10. Settings

Place advanced features under progressive disclosure.

The home screen should prioritize:

- Today's mission.
- Upcoming examination.
- Revision due.
- Pending lectures.
- Backlog.
- Recent uploads.
- Current progress.

Use the existing Graphite & Paper design system as the foundation.

Maintain:

- Light mode.
- Dark mode.
- High contrast.
- Responsive layout.
- Keyboard navigation.
- Accessibility.
- Clear typography.
- Consistent spacing.
- Mobile-friendly controls.
- Fast interactions.

Use professional, clean, minimal UI.

Do not create decorative dashboards filled with meaningless charts.

---

29. Upload experience

The ideal upload experience:

1. Student drops a lecture PDF.
2. Synadex starts local processing.
3. Progress is displayed.
4. Subject and chapter are detected.
5. Lecture number is detected.
6. Questions and theory are extracted.
7. Answers and explanations are separated.
8. Content is saved.
9. Revision sessions are created.
10. Planner is updated.

Display a useful completion summary:

"Lecture 05 imported."

- 24 questions detected.
- 18 theory sections extracted.
- 12 formulas detected.
- 19 answers identified.
- 5 answers unavailable.
- 3 items require review.
- 4 revision sessions scheduled.

All numbers must come from actual processing results.

---

30. Snotee integration

Preserve the existing optional Snotee integration architecture.

Do not invent APIs or claim integration is complete without verifying the actual Snotee repository and supported contracts.

Synadex must work independently.

If a verified integration becomes available, support importing or linking:

- Handwritten notes.
- Annotated PDFs.
- Ink strokes.
- Lecture notes.
- Study material.

Do not make Snotee mandatory.

---

31. Data ownership and backup

Preserve and improve:

- Local-first storage.
- Portable backup.
- Restore preview.
- Integrity verification.
- Optional encryption.
- Individual deletion.
- Full data deletion.
- Data export.
- BYOC synchronization.
- Conflict handling.

Backups must include:

- Original documents.
- Extracted content.
- Questions.
- Answers.
- Explanations.
- Planner.
- Revision history.
- Attempt history.
- Student progress.
- Model configuration.
- User corrections.

Avoid including unnecessary model binaries in normal backups.

Provide optional full backup including model files.

Never silently upload private study materials.

---

32. Future online ranking system — deferred

Do not implement the public ranking platform now.

However, keep the architecture extensible for a future optional web ranking system.

Future ranking may use:

- Verified study activity.
- Question practice.
- Accuracy.
- Study hours.
- Test performance.
- Consistency.

Keep future ranking participation optional.

Do not upload private notes, questions or personal data automatically.

Do not create a backend or mandatory account for this feature now.

---

33. Existing features

Preserve useful existing functionality:

- Exam template engine.
- Custom examination builder.
- Study Hub.
- CBT practice.
- Question bank.
- Mistake notebook.
- FSRS.
- PDF reader.
- Annotation tools.
- Focus Shield.
- Knowledge graph.
- Analytics.
- Automation rules.
- Study simulations.
- Coding workspace.
- Offline manual.
- Command center.
- Backup and restore.
- BYOC.
- Accessibility.
- Exam packs.
- Resource discovery.
- Notifications.

Integrate these features with the new intelligence engines instead of leaving them disconnected.

Existing features that are redundant should be consolidated carefully.

Do not silently remove requirements.

---

34. Implementation architecture

Design clear modular engines:

Synadex
├── Document Ingestion Engine
├── OCR Engine
├── Layout Intelligence Engine
├── Classification Engine
├── Knowledge Extraction Engine
├── Question Bank Engine
├── Answer Separation Engine
├── Formula Engine
├── Theory Engine
├── Local AI Engine
├── Institution Planner Engine
├── Adaptive Planning Engine
├── Revision Engine
├── Weakness Engine
├── Practice Engine
├── Mock Test Engine
├── Readiness Engine
├── Storage Engine
├── Backup Engine
└── UI / PWA

Use shared typed contracts and a consistent database schema.

Avoid circular dependencies.

Avoid duplicated business logic.

Use event-driven communication where appropriate.

All engines must share the same underlying student knowledge and activity data.

---

35. Database and migrations

Extend the existing schema with appropriate entities for:

- Documents.
- Document pages.
- Document regions.
- Extraction jobs.
- Extraction results.
- Subjects.
- Chapters.
- Topics.
- Lectures.
- Questions.
- Question options.
- Answers.
- Explanations.
- Theory sections.
- Formulas.
- Diagrams.
- Source references.
- Student attempts.
- Revision cards.
- Revision schedules.
- Planner events.
- Institution schedules.
- Study tasks.
- Weakness records.
- Mastery records.
- Examination goals.
- Model metadata.
- Confidence scores.
- Review inbox.
- Processing jobs.

Use stable IDs and source relationships.

Implement indexes, migrations and transactional consistency.

Preserve existing user data.

Test migrations against existing database versions.

Never reset the database automatically to solve migration failures.

---

36. Testing requirements

Create comprehensive unit, integration and end-to-end tests.

Test with realistic sample documents containing:

- Handwritten physics notes.
- Printed mathematics questions.
- Mixed handwritten and printed content.
- Hindi and English text.
- Mathematical equations.
- Diagrams.
- Multiple-choice questions.
- Multiple-correct questions.
- Integer questions.
- Missing answers.
- Answers directly below questions.
- Solutions on subsequent pages.
- Multi-page questions.
- Poor-quality scans.
- Duplicate PDFs.
- Updated institute planners.
- Conflicting schedules.
- Large documents.

Use appropriately licensed or synthetic test fixtures.

Test the entire workflow:

Upload → Extract → Organize → Practice → Submit → Reveal → Analyze → Revise → Replan.

Verify that:

- Answers remain hidden before submission.
- Original PDFs remain intact.
- Questions retain lecture numbering.
- Duplicate imports do not duplicate data.
- Planner updates do not erase completed tasks.
- Offline reload works.
- Processing resumes after interruption.
- Backups restore correctly.
- Low-confidence extraction is flagged.
- Unavailable AI does not crash the app.
- Database migrations preserve data.
- No fabricated analytics appear.

Run existing tests and fix regressions.

---

37. Real-world validation

Do not declare success merely because unit tests pass.

Validate the actual user experience using representative lecture PDFs and planners.

Measure:

- OCR accuracy.
- Question detection accuracy.
- Question type classification.
- Answer separation accuracy.
- Chapter classification accuracy.
- Lecture number detection.
- Processing time.
- Peak memory.
- Storage consumption.
- Planner correctness.
- Revision scheduling correctness.

Report measured results honestly.

If handwriting recognition is unreliable, document the limitation and provide a usable correction workflow.

Do not claim 100% accuracy without evidence.

---

38. Implementation order

Complete the work in integrated phases.

Phase A — Repository audit and architecture

Understand existing code and update the implementation plan.

Phase B — Document ingestion

Implement import, local storage, processing queue and source references.

Phase C — Document intelligence

Implement OCR, layout analysis, classification and extraction.

Phase D — Automatic organization

Implement lecture-wise question bank, theory library and formula library.

Phase E — Interactive practice

Implement question types, answer hiding, explanation reveal and attempt tracking.

Phase F — Institution planner intelligence

Implement planner import, comparison, calendar synchronization and conflict handling.

Phase G — Adaptive study intelligence

Implement revision scheduling, weakness analysis, daily missions and automatic replanning.

Phase H — Local AI

Integrate optional offline models, confidence handling and correction workflows.

Phase I — UI/UX consolidation

Connect all engines into a simple student-focused experience.

Phase J — Optimization and validation

Optimize storage, performance, accessibility, offline behavior and reliability.

Do not stop after producing architecture documents.

Implement each phase with working functionality and tests.

Maintain a resumable progress log.

---

39. Strict restrictions

Do not:

- Build native applications now.
- Add Tauri or Capacitor packaging now.
- Require paid APIs.
- Require cloud infrastructure.
- Require mandatory authentication.
- Add fake AI functionality.
- Use hardcoded extraction results.
- Create fake analytics.
- Generate fake ranks.
- Fabricate teacher answers.
- Hide incomplete features behind working-looking buttons.
- Replace real functionality with placeholders.
- Delete existing user data.
- Rewrite the entire repository unnecessarily.
- Add unnecessary dependencies.
- Bundle enormous AI models into the core application.
- Make conversational AI mandatory.
- Implement the public ranking website now.
- Claim untested functionality is verified.

---

40. Documentation and delivery

Update all relevant documentation to reflect the actual implementation.

Maintain:

- README.
- Product specification.
- Architecture.
- Requirements matrix.
- Database schema.
- API documentation.
- Testing documentation.
- User manual.
- Progress log.
- Known limitations.
- Installation guide.
- Model setup guide.
- Privacy policy.
- Open-source notices.
- Migration guide.
- Release checklist.

Clearly distinguish:

- Implemented.
- Tested.
- Partially implemented.
- Deferred.
- Unsupported.
- Requires optional model.
- Browser-limited.

At the end, provide:

1. Summary of major changes.
2. Summary of minor changes.
3. Working features.
4. Architecture changes.
5. Database changes.
6. Tests executed and results.
7. Performance measurements.
8. Remaining limitations.
9. Exact commands to run the application.
10. Instructions for testing a real PW lecture PDF.
11. Instructions for importing an institutional planner.
12. Instructions for enabling optional offline AI.

---

41. Final acceptance scenario

The project is successful when the following scenario works end-to-end:

A student uploads a teacher's handwritten Physics lecture PDF and an institutional study planner.

Synadex automatically:

1. Reads the lecture locally.
2. Detects the subject and chapter.
3. Identifies the lecture number.
4. Preserves the original PDF.
5. Extracts questions.
6. Detects question types.
7. Separates answers and explanations.
8. Extracts theory.
9. Extracts formulas.
10. Organizes everything by chapter and lecture.
11. Imports the institution's schedule.
12. Generates daily, weekly and monthly study tasks.
13. Schedules revision sessions.
14. Allows interactive question practice.
15. Hides answers until submission.
16. Records mistakes and performance.
17. Identifies weak concepts.
18. Recommends targeted practice.
19. Automatically adjusts future study plans.
20. Stores everything efficiently for long-term offline use.

The student should be able to use the system without chatting with an AI assistant or manually organizing hundreds of questions.

Final product principle:

Synadex should not merely store study material or display a timetable.

It should understand the student's study material, organize it, determine what the student should study next, and continuously adapt the preparation plan based on actual performance.

Build this as a genuinely functional offline-first study intelligence system, not another ordinary notes application.