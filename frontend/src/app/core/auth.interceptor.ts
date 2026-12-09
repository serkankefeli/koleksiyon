import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const adminArea = location.pathname.startsWith('/admin');
  const authenticated = request.clone({
    withCredentials: true,
    setHeaders: { 'X-Requested-With': 'XMLHttpRequest' }
  });

  return next(authenticated).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        if (adminArea) {
          if (location.pathname !== '/admin/login') location.assign('/admin/login');
        } else {
          window.dispatchEvent(new Event('customer-auth-invalid'));
        }
      }
      return throwError(() => error);
    })
  );
};
