import { ApplicationConfig, importProvidersFrom } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { IonicModule } from '@ionic/angular';
import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth.interceptor';
import { environment } from '../environments/environment';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideAnimations(),
    provideHttpClient(withInterceptors([authInterceptor])),
    importProvidersFrom(IonicModule.forRoot({ mode: 'md' })),
    // sw.js = Angular service worker + Background Sync za poruke (vidi src/sw.js)
    provideServiceWorker('sw.js', {
      enabled: environment.enableServiceWorker,
      // Aplikacija nikad nije potpuno "stabilna" (SignalR, interval za termine), pa je
      // ovo zapravo registracija nakon 5 s: dovoljno kasno da ne usporava prvo učitavanje,
      // a dovoljno rano da offline radi već od prve posjete
      registrationStrategy: 'registerWhenStable:5000',
    }),
  ],
};
