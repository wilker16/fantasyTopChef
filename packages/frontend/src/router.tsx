import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Landing } from './pages/Landing';
import { AuthCallback } from './pages/AuthCallback';
import { Dashboard } from './pages/Dashboard';
import { JoinLeague } from './pages/JoinLeague';
import { MyTeam } from './pages/MyTeam';
import { Standings } from './pages/Standings';
import { ScoreDetail } from './pages/ScoreDetail';
import { Tiebreakers } from './pages/Tiebreakers';
import { SmackTalk } from './pages/SmackTalk';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { CreateLeague } from './pages/admin/CreateLeague';
import { ManageLeague } from './pages/admin/ManageLeague';
import { EnterScores } from './pages/admin/EnterScores';
import { EpisodeRecap } from './pages/admin/EpisodeRecap';
import { SetScoringRules } from './pages/admin/SetScoringRules';
import { SetTiebreakers } from './pages/admin/SetTiebreakers';

export function AppRouter() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/auth/callback" element={<AuthCallback />} />

      {/* Protected — any logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/leagues/join" element={<JoinLeague />} />
        <Route path="/leagues/:leagueId/team" element={<MyTeam />} />
        <Route path="/leagues/:leagueId/standings" element={<Standings />} />
        <Route path="/leagues/:leagueId/scores" element={<ScoreDetail />} />
        <Route path="/leagues/:leagueId/tiebreakers" element={<Tiebreakers />} />
        <Route path="/leagues/:leagueId/chat" element={<SmackTalk />} />
      </Route>

      {/* Commissioner / Admin routes */}
      <Route element={<ProtectedRoute requireCommissioner />}>
        <Route path="/leagues/:leagueId/manage" element={<ManageLeague />} />
        <Route path="/leagues/:leagueId/recap" element={<EpisodeRecap />} />
        <Route path="/leagues/:leagueId/scoring-rules" element={<SetScoringRules />} />
        <Route path="/leagues/:leagueId/tiebreaker-setup" element={<SetTiebreakers />} />
      </Route>

      {/* Admin-only routes */}
      <Route element={<ProtectedRoute requireAdmin />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/leagues/create" element={<CreateLeague />} />
        <Route path="/admin/enter-scores" element={<EnterScores />} />
      </Route>
    </Routes>
  );
}
