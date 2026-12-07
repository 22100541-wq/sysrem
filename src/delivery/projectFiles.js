import enrollmentTest from '../tests/enrollment.test.js?raw';
import demoCatalog from '../data/demo-catalog.js?raw';
import enrollmentLogic from '../lib/enrollment.js?raw';
import statusLogic from '../lib/status.js?raw';
import studentHome from '../pages/StudentHome.jsx?raw';
import documentTabs from '../components/DocumentTabs.jsx?raw';
import reviewLayout from '../components/ReviewLayout.jsx?raw';
import enrollmentPage from '../pages/EnrollmentPage.jsx?raw';
import medicalDatesTest from '../tests/medical-dates.test.js?raw';
import medicalDates from '../services/medical-dates.js?raw';
import medicalEvidence from '../services/medical-evidence.js?raw';
import attendanceForm from '../services/attendance-form.js?raw';
import seed from '../../supabase/seed.sql?raw';
import file1 from '../../.gitignore?raw';
import file2 from '../../README.md?raw';
import file3 from '../../docs/검증목록.md?raw';
import file4 from '../../index.html?raw';
import file5 from '../../package.json?raw';
import file6 from '../../postcss.config.js?raw';
import file7 from '../App.jsx?raw';
import file8 from '../components/FilePreview.jsx?raw';
import file9 from '../components/Layout.jsx?raw';
import file10 from '../components/PdfViewer.jsx?raw';
import file11 from '../components/RequestList.jsx?raw';
import studentProgress from '../components/StudentRequestProgress.jsx?raw';
import file12 from '../components/Signature.jsx?raw';
import file13 from '../components/StudentFields.jsx?raw';
import file14 from '../components/TeamReview.jsx?raw';
import file15 from '../components/UI.jsx?raw';
import file16 from '../data/demo.js?raw';
import file17 from '../hooks/useAttendance.js?raw';
import file18 from '../lib/domain.js?raw';
import file19 from '../main.jsx?raw';
import file20 from '../pages/AdminPage.jsx?raw';
import file21 from '../pages/AuthPage.jsx?raw';
import file22 from '../pages/CoursesPage.jsx?raw';
import file23 from '../pages/GuidePage.jsx?raw';
import file24 from '../pages/ProfessorPage.jsx?raw';
import file25 from '../pages/ProfilePage.jsx?raw';
import file26 from '../pages/RequestDetail.jsx?raw';
import file27 from '../pages/RequestForm.jsx?raw';
import file28 from '../services/api.js?raw';
import file29 from '../services/files.js?raw';
import file30 from '../services/local.js?raw';
import file31 from '../services/pdf-worker.js?raw';
import file32 from '../services/pdf.js?raw';
import file33 from '../styles/index.css?raw';
import file34 from '../tests/domain.test.js?raw';
import file35 from '../../supabase/config.toml?raw';
import file36 from '../../supabase/functions/_shared/domain.js?raw';
import file37 from '../../supabase/functions/_shared/pdf.js?raw';
import file38 from '../../supabase/functions/attendance-api/index.ts?raw';
import file39 from '../../supabase/migrations/004_unified_professor.sql?raw';
import file40 from '../../tailwind.config.js?raw';
import file41 from '../../vite.config.js?raw';

export const files = {
  '.env.example': 'VITE_SUPABASE_URL=\nVITE_SUPABASE_ANON_KEY=\n',
  '.gitignore': file1,
  'README.md': file2,
  'docs/검증목록.md': file3,
  'index.html': file4.replace('/src/delivery/preview.jsx', '/src/main.jsx')
    .replace(/^.*jszip.*\n/m, ''),
  'package.json': file5,
  'postcss.config.js': file6,
  'src/App.jsx': file7,
  'src/components/FilePreview.jsx': file8,
  'src/components/Layout.jsx': file9,
  'src/components/PdfViewer.jsx': file10,
  'src/components/RequestList.jsx': file11,
  'src/components/StudentRequestProgress.jsx': studentProgress,
  'src/components/DocumentTabs.jsx': documentTabs,
  'src/components/ReviewLayout.jsx': reviewLayout,
  'src/components/Signature.jsx': file12,
  'src/components/StudentFields.jsx': file13,
  'src/components/TeamReview.jsx': file14,
  'src/components/UI.jsx': file15,
  'src/data/demo.js': file16,
  'src/data/demo-catalog.js': demoCatalog,
  'src/hooks/useAttendance.js': file17,
  'src/lib/domain.js': file18,
  'src/lib/enrollment.js': enrollmentLogic,
  'src/lib/status.js': statusLogic,
  'src/main.jsx': file19,
  'src/pages/AdminPage.jsx': file20,
  'src/pages/AuthPage.jsx': file21,
  'src/pages/CoursesPage.jsx': file22,
  'src/pages/EnrollmentPage.jsx': enrollmentPage,
  'src/pages/GuidePage.jsx': file23,
  'src/pages/ProfessorPage.jsx': file24,
  'src/pages/StudentHome.jsx': studentHome,
  'src/pages/ProfilePage.jsx': file25,
  'src/pages/RequestDetail.jsx': file26,
  'src/pages/RequestForm.jsx': file27,
  'src/services/api.js': file28,
  'src/services/attendance-form.js': attendanceForm,
  'src/services/files.js': file29,
  'src/services/medical-dates.js': medicalDates,
  'src/services/medical-evidence.js': medicalEvidence,
  'src/services/local.js': file30,
  'src/services/pdf-worker.js': file31,
  'src/services/pdf.js': file32,
  'src/styles/index.css': file33,
  'src/tests/domain.test.js': file34,
  'src/tests/enrollment.test.js': enrollmentTest,
  'src/tests/medical-dates.test.js': medicalDatesTest,
  'supabase/config.toml': file35,
  'supabase/functions/_shared/domain.js': file36,
  'supabase/functions/_shared/pdf.js': file37,
  'supabase/functions/attendance-api/index.ts': file38,
  'supabase/migrations/004_unified_professor.sql': file39,
  'tailwind.config.js': file40,
  'vite.config.js': file41,
  'supabase/seed.sql': seed,
};
