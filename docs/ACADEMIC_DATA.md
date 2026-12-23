# Academic data format

Pathway provides links to official [ASSIST](https://assist.org/), [UC transfer admission](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/preparing-to-transfer/basic-requirements.html), [CSU admission guidance](https://www.calstate.edu/attend/student-services/Documents/csu-admission-handbook.pdf), [UC TAG](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/uc-transfer-programs/transfer-admission-guarantee-tag.html), and [CSU ADT](https://www.calstate.edu/apply/transfer/pages/ccc-associate-degree-for-transfer.aspx). Major-specific agreements and catalog records must be reviewed for the student's college and academic year. Pathway does not have an authoritative live articulation feed.

## Reviewed dataset

In Explore universities, download the JSON template and fill it using published agreements, then import the completed file. The import checks schema, source URLs, verification dates and course references. A reviewer must independently check all facts. Set the profile college to the exact dataset institution name.

- Root: version (1), institution (college name), courses (array), programs (array).
- Course: code, title, units, prerequisites and corequisites (arrays of exact course codes), prerequisitesVerified (true after checking), sourceUrl (HTTPS), verifiedOn (YYYY-MM-DD), optional transferUC and transferCSU (booleans), offeredTerms (seasons or named terms).
- Program: id, university, major, system (UC, CSU or ADT), academicYear, sourceUrl, verifiedOn, requirements, verified, completeData, minUnits, minGpa, optional deadlineTerm and pathway.
- Requirement: id, title, type, academicYear, sourceUrl, verifiedOn, verified, alternatives (an array of groups, each group containing every needed course code), optional minimumGrade and deadlineTerm.

Each requirement's academic year must match the program. An alternative group represents an AND relationship, while groups represent OR choices. Leave unverified items explicitly unverified. Use exact source URLs and verify prerequisite alternatives, repeat and grade rules, transferable totals, application conditions, and catalog rights. The supported prerequisite lists represent required courses; complex prerequisite alternatives need further modeling. Unknown term availability is displayed as an assumption.

The bounded optimizer minimizes new scheduled units, last completion term, summer courses and term-load imbalance. It distinguishes infeasibility from an exhausted search budget. It does not infer elective requirements or competitive admission odds. A counselor should review any resulting plan.

## Transcript privacy

Text-based PDFs are processed in the browser with PDF.js. Only reviewed records are retained in the planner. Scanned PDFs and unsupported transcript formats require manual entry. No OCR service is used. US academic renewal, repeated-course credits and GPA exclusions must be checked individually. Source links and reviewed dates accompany imported academic datasets; the application does not certify their provenance.

PDF.js is distributed under the included Apache-2.0 license in vendor/pdfjs/LICENSE.
