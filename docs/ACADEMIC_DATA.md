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

Text-based PDFs are processed in the browser with PDF.js. Only reviewed records are retained in the planner. Scanned PDFs use locally bundled Tesseract OCR with English recognition, up to ten scanned pages per file. OCR can misread characters or omit rows, so review the original and correct all fields before saving. Unsupported formats require manual entry. No document is sent to an OCR service. US academic renewal, repeated-course credits and GPA exclusions must be checked individually. Source links and reviewed dates accompany imported academic datasets; the application does not certify their provenance.

PDF.js is distributed under the included Apache-2.0 license in vendor/pdfjs/LICENSE.

## Built-in autocomplete data

- [College of the Canyons 2026–27 catalog](https://www.canyons.edu/administration/instruction/catalog/) PDF v3, published addendum and errata. Fixed-unit credit course facts (code, title, units and PDF page) are included where the source extraction produced a clear row; variable-unit and ambiguous records may be missing. No transferability or prerequisite rules are inferred from titles.
- [College of the Canyons common course numbering](https://www.canyons.edu/studentservices/counseling/Common-Course-Numbering.php) for recognized historical aliases.
- [COC 2026–27 academic programs](https://www.canyons.edu/studentservices/outreach/welcomecenter/Academic-Programs-26_27.pdf) for degree and certificate suggestions.
- [California Community Colleges directory](https://www.cccco.edu/students/find-a-college/college-alphabetical-listing/), [UC campuses](https://admission.universityofcalifornia.edu/campuses-majors/), [CSU campuses](https://www.calstate.edu/attend/campuses) and [Stanford University](https://www.stanford.edu/) for institution names.
- [UCLA Registrar active undergraduate program codes](https://registrar.ucla.edu/faculty-staff/courses-and-programs/major-and-minor-codes/undergraduate-majors-and-premajors) for campus-specific major suggestions. An offered major is not a verified transfer pathway.

## Approved ASSIST course extracts

ASSIST's [Data page](https://resource.assist.org/data) describes access restrictions and the approved request process. Its [V3 data specification](https://resource.assist.org/Portals/0/ASSIST%20Data%20Extract%20%26%20API%20Specifications%20V3_docx.pdf) describes the standard tilde-delimited institution file and transferable course files #1 (UC) and #2 (CSU). The documented API requires a provisioned API key and endpoint documentation, and third-party public data fulfillment remains restricted. Pathway does not call undocumented endpoints or publish restricted extracts.

If you have authorized access, select Explore universities > Import approved ASSIST files. Select the original institutions file plus the UC and/or CSU extracts. Pathway filters to COC using the official institution code mapping, compares exact course code, semester-unit range and effective term, and shows matches before saving positive classifications. Credit limitations remain for manual review, as do unmatched records. The app does not retain the source files. Campus-major articulation still requires a reviewed agreement in the JSON format above.

Tesseract.js 6.0.1, Tesseract.js-core 6.1.2 and the English best-integer language data from @tesseract.js-data/eng 1.0.0 are bundled with their license notices in vendor/ocr. The OCR library is loaded only when scanned pages are detected.
