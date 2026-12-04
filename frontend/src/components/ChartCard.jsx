import { ResponsiveContainer } from 'recharts';
import Card from './Card.jsx';
import EmptyState from './EmptyState.jsx';

export const CHART_COLORS = ['#4338ca', '#0891b2', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#64748b'];

export default function ChartCard({ title, description, height = 260, isEmpty, children, actions }) {
  return (
    <Card title={title} description={description} actions={actions}>
      {isEmpty ? (
        <EmptyState title="No data yet" message="This chart will populate as records are added." />
      ) : (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
