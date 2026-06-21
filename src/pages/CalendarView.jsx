import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isSameDay, addMonths, subMonths, parseISO, isToday } from 'date-fns';
import { uk } from 'date-fns/locale';
import { STATUS_COLORS } from '@/lib/constants';
import OrderDetail from '@/components/orders/OrderDetail';
import { useAuth } from '@/lib/AuthContext';

export default function CalendarView() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { data: orders = [] } = useQuery({
    queryKey: ['workOrders'],
    queryFn: () => base44.entities.WorkOrder.list('-due_date'),
  });

  // Build calendar grid
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = [];
  let day = gridStart;
  while (day <= gridEnd) {
    days.push(day);
    day = addDays(day, 1);
  }

  const getOrdersForDay = (date) =>
    orders.filter(o => o.due_date && isSameDay(parseISO(o.due_date), date));

  const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground capitalize">
            {format(currentMonth, 'LLLL yyyy', { locale: uk })}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Дедлайни нарядів</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date())}>
            Сьогодні
          </Button>
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b border-border bg-muted/40">
          {WEEKDAYS.map(wd => (
            <div key={wd} className="py-2 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {wd}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7">
          {days.map((d, idx) => {
            const dayOrders = getOrdersForDay(d);
            const inMonth = isSameMonth(d, currentMonth);
            const today = isToday(d);
            return (
              <div
                key={idx}
                className={`min-h-[100px] p-1.5 border-b border-r border-border last:border-r-0 ${
                  !inMonth ? 'bg-muted/20' : 'bg-background'
                } ${idx % 7 === 5 || idx % 7 === 6 ? 'bg-muted/10' : ''}`}
              >
                {/* Day number */}
                <div className="flex justify-end mb-1">
                  <span className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                    today
                      ? 'bg-primary text-primary-foreground font-bold'
                      : inMonth
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                  }`}>
                    {format(d, 'd')}
                  </span>
                </div>

                {/* Orders */}
                <div className="space-y-0.5">
                  {dayOrders.slice(0, 3).map(order => (
                    <button
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate leading-tight transition-opacity hover:opacity-80 ${
                        STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-600'
                      }`}
                      title={`${order.patient_name} — ${order.status}`}
                    >
                      {order.patient_name || order.order_number}
                    </button>
                  ))}
                  {dayOrders.length > 3 && (
                    <span className="text-[9px] text-muted-foreground px-1">
                      +{dayOrders.length - 3} ще
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-4">
        {Object.entries(STATUS_COLORS).map(([status, cls]) => (
          <div key={status} className="flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded-sm ${cls}`} />
            <span className="text-xs text-muted-foreground">{status}</span>
          </div>
        ))}
      </div>

      {selectedOrder && (
        <OrderDetail
          order={selectedOrder}
          open={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
}