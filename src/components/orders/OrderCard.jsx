import { Card, CardContent } from '@/components/ui/card';
import StatusBadge from '@/components/StatusBadge';
import { Calendar, UserRound, Building2, Wrench } from 'lucide-react';
import { format } from 'date-fns';
import { uk } from 'date-fns/locale';

export default function OrderCard({ order, onClick }) {
  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-all hover:border-primary/30 active:scale-[0.99]"
      onClick={() => onClick(order)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <span className="text-xs font-mono text-muted-foreground">{order.order_number}</span>
          <StatusBadge status={order.status} />
        </div>
        <h3 className="font-semibold text-sm mb-2 truncate">{order.patient_name}</h3>
        <div className="space-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3 h-3" />
            <span className="truncate">{order.clinic_name || '—'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <UserRound className="w-3 h-3" />
            <span className="truncate">{order.doctor_name || '—'}</span>
          </div>
          {order.technician_name && (
            <div className="flex items-center gap-1.5">
              <Wrench className="w-3 h-3" />
              <span className="truncate">{order.technician_name}</span>
            </div>
          )}
          {order.due_date && (
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3 h-3" />
              <span>{format(new Date(order.due_date), 'd MMM', { locale: uk })}</span>
            </div>
          )}
        </div>
        {order.total_amount > 0 && (
          <div className="mt-2 pt-2 border-t text-right">
            <span className="text-sm font-bold">{order.total_amount?.toFixed(2)} грн</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}