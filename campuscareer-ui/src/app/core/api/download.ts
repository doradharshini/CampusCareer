import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

/**
 * Downloads a protected file. A plain <a href> cannot send our "Authorization: Bearer" header,
 * so we fetch the bytes with HttpClient (the interceptor adds the token), wrap them in a
 * temporary blob: URL, click a hidden link, then free the URL.
 */
export function downloadFile(http: HttpClient, url: string, fileName: string): Observable<void> {
  return http.get(url, { responseType: 'blob' }).pipe(
    map((blob) => {
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(objectUrl);
    }),
  );
}
