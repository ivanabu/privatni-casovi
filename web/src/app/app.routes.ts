import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  // Početna je na "/" — isti URL kao canonical i sitemap. Stari linkovi /home preusmjeravaju ovamo
  // (na Vercelu i trajnim HTTP preusmjerenjem, vidi vercel.json).
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/home/home.component').then((m) => m.HomeComponent),
  },
  { path: 'home', redirectTo: '', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/register/register.component').then(
        (m) => m.RegisterComponent,
      ),
  },
  {
    path: 'verify-email',
    loadComponent: () =>
      import('./pages/verify-email/verify-email.component').then(
        (m) => m.VerifyEmailComponent,
      ),
  },
  {
    path: 'zaboravljena-lozinka',
    loadComponent: () =>
      import('./pages/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent,
      ),
  },
  {
    path: 'reset-lozinke',
    loadComponent: () =>
      import('./pages/reset-password/reset-password.component').then(
        (m) => m.ResetPasswordComponent,
      ),
  },
  {
    path: 'nastavnici',
    loadComponent: () =>
      import('./pages/teacher-list/teacher-list.component').then(
        (m) => m.TeacherListComponent,
      ),
  },
  {
    path: 'nastavnik/:id',
    loadComponent: () =>
      import('./pages/teacher-profile/teacher-profile.component').then(
        (m) => m.TeacherProfileComponent,
      ),
  },
  {
    path: 'casovi/:predmet',
    loadComponent: () =>
      import('./pages/subject-city/subject-city.component').then(
        (m) => m.SubjectCityComponent,
      ),
  },
  {
    path: 'casovi/:predmet/:grad',
    loadComponent: () =>
      import('./pages/subject-city/subject-city.component').then(
        (m) => m.SubjectCityComponent,
      ),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'poruke',
    loadComponent: () =>
      import('./pages/chat/chat.component').then((m) => m.ChatComponent),
    canActivate: [authGuard],
  },
  {
    path: 'poruke/:kontaktId',
    loadComponent: () =>
      import('./pages/chat/chat.component').then((m) => m.ChatComponent),
    canActivate: [authGuard],
  },
  {
    path: 'obavjestenja',
    loadComponent: () =>
      import('./pages/obavjestenja/obavjestenja.component').then(
        (m) => m.ObavjestenjaComponent,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'rezervacije',
    loadComponent: () =>
      import('./pages/bookings/bookings.component').then(
        (m) => m.BookingsComponent,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'profil',
    loadComponent: () =>
      import('./pages/profile-edit/profile-edit.component').then(
        (m) => m.ProfileEditComponent,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'uslovi-koristenja',
    loadComponent: () =>
      import('./pages/terms/terms.component').then((m) => m.TermsComponent),
  },
  {
    path: 'politika-privatnosti',
    loadComponent: () =>
      import('./pages/privacy/privacy.component').then(
        (m) => m.PrivacyComponent,
      ),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./pages/admin/admin.component').then((m) => m.AdminComponent),
    canActivate: [adminGuard],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/not-found/not-found.component').then(
        (m) => m.NotFoundComponent,
      ),
  },
];
