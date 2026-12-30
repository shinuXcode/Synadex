### Synadex — Shippable Milestone Roadmap



### Phase 1 — Foundation & Document Intelligence

### M0 — Repository Audit

Priority: Critical

* Audit existing code and database.

* Identify working, broken and mock features.

* Preserve existing user data.

* Establish architecture and testing baseline.

* Create implementation roadmap.

Ship when: Existing application builds and tests pass.

### M1 — Smart Document Import

* PDF, image and CSV import.

* Drag-and-drop upload.

* Original document storage.

* Duplicate detection.

* Processing queue with progress.

* Offline persistence.

* Class Notes viewer.

Ship when: Student uploads a PW PDF and accesses it offline after restarting.

### M2 — Offline OCR Engine

* Embedded PDF text extraction.

* Handwriting recognition.

* Mathematical notation recognition.

* Page segmentation.

* Confidence scoring.

* Correction interface.

* Optional local model installation.

Ship when: Real handwritten lecture PDFs produce usable extracted content.

### M3 — Document Intelligence

* Automatic question detection.

* Theory detection.

* Answer and explanation separation.

* Question numbering.

* Lecture and chapter identification.

* Multi-page question detection.

* Source-page linking.

Ship when: One uploaded lecture automatically produces structured questions and theory.

### Phase 2 — Automatic Study Material

### M4 — Intelligent Question Bank

* Automatic question bank creation.

* Chapter → Lecture → Question hierarchy.

* Single-correct MCQ.

* Multiple-correct MCQ.

* Integer and numerical questions.

* Equation input.

* Subjective questions.

* Duplicate detection.

Ship when: Students can practise extracted questions without manually entering them.

### M5 — Hidden Answer & Practice Engine

* Hide answers before submission.

* Hide teacher explanations.

* Mask answer regions in question images.

* Automatic answer checking.

* Marks and negative marking.

* Attempt history.

* Retry system.

* Missing-answer handling.

Ship when: A student can attempt a real extracted question and reveal its solution only after submission.

### M6 — Theory & Formula Intelligence

* Automatic theory library.

* Formula extraction.

* Chapter-wise formula sheets.

* Lecture-wise organization.

* Related question linking.

* Source references.

* Automatic revision cards.

Ship when: One PDF populates Class Notes, Question Bank and Theory Library automatically.

### First major release — v1.0

Milestones M0–M6

Upload lecture PDF

Offline document intelligence

Class Notes

Question Bank

Theory Library

### Phase 3 — Autonomous Study Planning

### M7 — Institution Planner Import

* PDF, CSV and spreadsheet planner import.

* Automatic lecture schedule detection.

* Test date extraction.

* Chapter start and end dates.

* Planner version comparison.

* Automatic calendar synchronization.

* Conflict detection.

Ship when: Uploading a PW planner automatically creates academic events.

### M8 — Automatic Study Planner

* Daily planner.

* Weekly planner.

* Monthly planner.

* Multiple examination goals.

* Available study hours.

* Syllabus completion targets.

* Priority-based scheduling.

* Realistic workload distribution.

Ship when: Synadex independently generates actionable study tasks.

### M9 — Adaptive Backlog Engine

* Missed task detection.

* Automatic rescheduling.

* Deadline awareness.

* Backlog prioritization.

* Workload balancing.

* Manual override and undo.

* Explain why plans changed.

Ship when: Missing three study sessions automatically restructures the upcoming schedule.

### M10 — Intelligent Revision Engine

* FSRS spaced repetition.

* Automatic revision scheduling.

* Weak-question repetition.

* Formula revision.

* Theory revision.

* Exam-aware revision.

* Retention tracking.

Ship when: Every completed practice session automatically influences future revision.

### Second major release — v2.0

Milestones M7–M10

Today's Mission

Rotational Motion — Lecture 05

Revise theory · 20 min

Physics — Q12–Q25

Weak-topic practice · 35 min

Chemical Bonding

Spaced revision · 15 min

Illustrative daily mission

### Phase 4 — Study Intelligence

### M11 — Performance Intelligence

* Accuracy tracking.

* Time per question.

* Chapter mastery.

* Mistake patterns.

* Difficulty analysis.

* Weak-topic detection.

* Learning progress history.

Ship when: Synadex identifies weak topics using actual attempt data.

### M12 — Adaptive Practice

* Personalized question selection.

* Difficulty adjustment.

* Prerequisite-based practice.

* Mistake-based practice.

* Mixed chapter tests.

* Automatic mock generation.

* Knowledge dependency graph.

Ship when: Two students with different performance histories receive different practice sessions.

### M13 — Examination Readiness

* JEE Main readiness.

* JEE Advanced readiness.

* Boards readiness.

* Custom examination support.

* Syllabus coverage.

* Revision health.

* Mock performance.

* Explainable readiness estimates.

Ship when: Students understand exactly where their preparation is lacking.

### Phase 5 — Local AI Intelligence

### M14 — Local AI Runtime

* Optional 1B–3B parameter models.

* Offline inference.

* Model download and import.

* CPU-compatible execution where feasible.

* Model management.

* Memory limits.

* Structured output validation.

Ship when: Local AI performs useful classification without external APIs.

### M15 — Intelligent Solution Engine

* Missing-answer detection.

* Local solution generation.

* Mathematical verification where possible.

* Teacher vs AI answer separation.

* Confidence and verification status.

* Local answer-key matching.

Ship when: Missing answers can be generated locally and clearly marked as verified or unverified.

### M16 — Continuous Intelligence

* Automatic classification improvements.

* Remember user corrections.

* Cross-lecture concept linking.

* Duplicate concept detection.

* Personalized study recommendations.

* Automatic planner optimization.

Ship when: The entire system adapts based on accumulated student activity.

### Phase 6 — Optimization & Release

### M17 — Storage Optimization

* Content-addressed document storage.

* Reference-based question extraction.

* No unnecessary image duplication.

* Compression.

* Cache management.

* Storage dashboard.

* Model storage management.

Ship when: Long-term usage is benchmarked with hundreds of lecture PDFs.

### M18 — Reliability & Offline

* Crash recovery.

* Database migration testing.

* Backup and restore.

* Offline reload testing.

* Large-document testing.

* Browser compatibility.

* Low-end device optimization.

* Accessibility.

Ship when: The complete workflow survives restarts, interruptions and offline usage.

### M19 — UI/UX Consolidation

* Today dashboard.

* Unified upload experience.

* Review inbox.

* Simplified navigation.

* Remove redundant screens.

* Responsive PWA.

* Consistent design system.

Ship when: A new student can use Synadex without reading a manual.

### Phase 7 — Future Features (Deferred)

| Milestone | Feature                        |
| --------- | ------------------------------ |
| M20       | Optional online ranking        |
| M21       | Student leaderboard            |
| M22       | Institution integration        |
| M23       | Anonymous community statistics |
| M24       | Native applications            |

Do not implement Phase 7 now. Native applications are explicitly out of scope.

### Release roadmap

v0.1

Foundation

M0–M1

v0.2

Document Intelligence

M2–M3

v1.0

Automatic Study Material

M4–M6

v1.5

Autonomous Planner

M7–M9

v2.0

Revision Intelligence

M10–M13

v2.5

Local AI

M14–M16

v3.0

Production-ready PWA

M17–M19

### Implementation rules for Antigravity

Har milestone ke prompt ke end mein ye instructions dena:

## Mandatory milestone execution rules

1. Inspect the existing repository before implementation.
2. Implement only the current milestone.
3. Reuse existing working components.
4. Do not introduce unnecessary dependencies.
5. Preserve existing user data.
6. Implement real functionality, not mock interfaces.
7. Write unit, integration and end-to-end tests.
8. Run the complete existing test suite.
9. Fix all regressions introduced by this milestone.
10. Verify offline functionality.
11. Update documentation and requirements matrix.
12. Record actual limitations and unfinished work.
13. Provide a milestone completion report.
14. Do not proceed to the next milestone without approval.
15. Never claim a feature is working unless it has been tested.

Each milestone must leave the repository in a runnable, deployable state.

### My recommended priority

Build first

M0–M6

Automatic PDF intelligence and interactive question bank.

Build next

M7–M10

Autonomous planning and revision.

After validation

M11–M16

Adaptive intelligence and local AI.

Release polish

M17–M19

Storage, reliability and UX.

Sabse important: M3 ko underestimate mat karna.