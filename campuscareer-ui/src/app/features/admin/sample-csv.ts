/** The exact CSV header from the API contract. */
export const CSV_HEADER = 'email,role,full_name,department,graduation_year,company,job_title,skills';

/** A tiny FAKE sample (example.com addresses, invented names). Skills are separated by ';'. */
const SAMPLE_ROWS = [
  'new.student1@example.com,STUDENT,Test Student One,Computer Science,2027,,,Java;SQL;Git',
  'new.student2@example.com,STUDENT,Test Student Two,Electronics,2026,,,Python;Embedded C',
  'new.alumni1@example.com,ALUMNI,Test Alumnus One,Computer Science,2019,Example Corp,Software Engineer,Java;Spring Boot;AWS',
  'new.alumni2@example.com,ALUMNI,Test Alumnus Two,Mechanical,2017,Sample Systems,Product Manager,Roadmaps;SQL',
];

export function sampleCsv(): string {
  return [CSV_HEADER, ...SAMPLE_ROWS].join('\n') + '\n';
}

/** Builds a file in memory and makes the browser download it (no server call). */
export function downloadText(filename: string, text: string, type = 'text/csv'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
