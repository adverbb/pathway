# Pathway

A responsive academic and transfer planning website for California community college students pursuing a UC or CSU degree.

## Features

- Course management with course codes, names, units, grades, terms and transferability.
- Separate current, upcoming, and completed course sections with grade checkmarks and subject icons.
- Course search suggestions match code, subject, partial title, and common spelling errors.
- Credit-weighted GPA and transferable unit progress.
- Assignment deadlines, completion and overdue indicators.
- Import a course catalog JSON file for course code suggestions and automatic title and unit filling.
- GPA forecast using a 3.50 future-course average.
- Personal transfer requirements checklist and official UC, CSU and ASSIST resources.
- Local browser storage, JSON data backup and restore, and a demo dataset.

## Run locally

Download this repository and open `index.html` in a modern browser. No installation, backend or API keys required.

To run a local server: `python -m http.server 8000`.
Visit http://localhost:8000.

## Deploy with GitHub Pages

Open repository Settings > Pages, select Deploy from a branch, choose main and / (root), and save.

## Official transfer resources

- [ASSIST](https://assist.org/)
- [UC transfer requirements](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/preparing-to-transfer/basic-requirements.html)
- [CSU transfer admissions](https://www.calstate.edu/apply/transfer)
- [CSU Transfer Planner](https://csutransfer.myliaison.com/)

Transfer progress uses the courses you enter and mark transferable. Verify requirements with ASSIST, the intended university and a transfer counselor. Letter-grade GPA uses a credit-weighted 4.0 scale; P, NP and W are excluded. Repeat-course policies may differ by institution.

## Privacy

Records are stored on the current browser and can be backed up to a JSON file.

## Roadmap

- Verified college catalog API integrations
- Custom GPA what-if projections
- LMS assignment imports
- Major-specific articulation mapping

## Catalog import
Under My courses, import a JSON array of records such as [{"code":"EXAMPLE 101","title":"Example Course","units":3}]. Use your college catalog as the source for real course data.

