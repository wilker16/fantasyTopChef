import { Navigate, Outlet, useParams } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useLeague } from '../hooks/useLeague';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

interface Props {
  requireAdmin?: boolean;
  requireCommissioner?: boolean;
}

export const ProtectedRoute: React.FC<Props> = ({ requireAdmin, requireCommissioner }) => {
  const { user, isLoading, isAdmin } = useAuth();
  const { leagueId } = useParams();
  const { league, isLoading: leagueLoading } = useLeague(leagueId);

  if (isLoading) return <LoadingSpinner fullscreen />;
  if (!user) return <Navigate to="/" replace />;

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (requireCommissioner) {
    if (leagueLoading) return <LoadingSpinner fullscreen />;
    if (!league?.isCommissioner && !isAdmin) {
      return <Navigate to={`/leagues/${leagueId}/standings`} replace />;
    }
  }

  return <Outlet />;
};
