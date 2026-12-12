import { Center, Spinner } from '@chakra-ui/react'
import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { AppLayout } from './components/layout/AppLayout'
import { PublicLayout } from './components/layout/PublicLayout'

const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const QuestionnaireListPage = lazy(() => import('./pages/QuestionnaireListPage'))
const QuestionnaireCreatePage = lazy(() => import('./pages/QuestionnaireCreatePage'))
const QuestionnaireEditPage = lazy(() => import('./pages/QuestionnaireEditPage'))
const SharePage = lazy(() => import('./pages/SharePage'))
const ResultsPage = lazy(() => import('./pages/ResultsPage'))
const SurveyPage = lazy(() => import('./pages/SurveyPage'))
const ThanksPage = lazy(() => import('./pages/ThanksPage'))
const NotAvailablePage = lazy(() => import('./pages/NotAvailablePage'))

function Loading() {
  return (
    <Center minH="50vh">
      <Spinner size="xl" color="brand.500" />
    </Center>
  )
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Navigate to="/questionnaires" replace />} />
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/s/:slug" element={<SurveyPage />} />
          <Route path="/s/:slug/thanks" element={<ThanksPage />} />
        </Route>
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/questionnaires" element={<QuestionnaireListPage />} />
          <Route path="/questionnaires/new" element={<QuestionnaireCreatePage />} />
          <Route path="/questionnaires/:id/edit" element={<QuestionnaireEditPage />} />
          <Route path="/questionnaires/:id/share" element={<SharePage />} />
          <Route path="/questionnaires/:id/results" element={<ResultsPage />} />
        </Route>
        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotAvailablePage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
