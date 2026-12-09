import {
  HttpInterceptorFn,
  HttpRequest,
  HttpHandlerFn,
  HttpErrorResponse,
} from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
) => {
  if (!req.url.includes('/api/')) {
    return next(req);
  }

  // Injector uzimamo odmah (dok smo u injection contextu). AuthService se dohvata tek
  // kad zatreba: inject() unutar catchError bi bacio NG0203, a direktan inject ovdje
  // bi napravio kružnu zavisnost, jer AuthService šalje zahtjeve već u konstruktoru.
  const injector = inject(Injector);

  // Skip adding auth header for auth endpoints that don't need it
  const isAuthEndpoint =
    /\/api\/auth\/(login|register|send-verification|verify-code|refresh|logout|forgot-password|reset-password)/.test(
      req.url,
    );

  // Zahtjev koji već nosi svoj Authorization header (npr. odjava push-a) ne diramo
  const hasOwnAuth = req.headers.has('Authorization');
  const token = localStorage.getItem('auth_token');
  const authReq =
    !isAuthEndpoint && !hasOwnAuth ? withToken(req, token) : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      // Na 401 jednom pokušavamo da osvježimo token (ne za auth rute i ne bez refresh tokena)
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isAuthEndpoint &&
        !hasOwnAuth
      ) {
        const auth = injector.get(AuthService);
        if (!auth.getRefreshToken()) {
          return throwError(() => error);
        }
        return auth.refreshAccessToken().pipe(
          // Ako refresh ne uspije, pozivalac dobija originalnu 401 grešku.
          // catchError mora biti PRIJE switchMap: inače bi hvatao i grešku ponovljenog zahtjeva
          // (npr. 409 "Termin je zauzet") i zamijenio je sa 401, pa korisnik ne bi vidio pravi razlog.
          catchError(() => throwError(() => error)),
          switchMap(() =>
            next(withToken(req, localStorage.getItem('auth_token'))),
          ),
        );
      }
      return throwError(() => error);
    }),
  );
};
