import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, Clock, CheckCircle2, AlertTriangle, Building2, TrendingUp } from 'lucide-react';
import { ORDER_STATUSES, STATUS_COLORS } from '@/lib/constants';
import { format, isAfter, isBefore, addDays } from 'date-fns';
import { uk } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import StatusBadge from '@/components/StatusBadge';

export default function Dashboard() {
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['workOrders'],
    queryFn: () => base44.entities.WorkOrder.list('-created_date'),
  });

  const { data: clinics = [] } = useQuery({ queryKey: ['clinics'], queryFn: () => base44.entities.Clinic.list() });

  const { data: serviceCosts = [] } = useQuery({
    queryKey: ['serviceCosts'],
    queryFn: () => base44.entities.ServiceCost.list(),
  });

  const stats = {
    total: orders.length,
    active: orders.filter(o => ['В роботі', 'На примірці'].includes(o.status)).length,
    ready: orders.filter(o => o.status === 'Готовий').length,
    overdue: orders.filter(o => {
      if (!o.due_date || ['Зданий', 'Скасований'].includes(o.status)) return false;
      return isBefore(new Date(o.due_date), new Date());
    }).length,
    totalRevenue: orders.filter(o => o.status === 'Зданий').reduce((s, o) => s + (o.total_amount || 0), 0),
    totalProfit: serviceCosts.reduce((s, c) => s + (c.net_profit || 0), 0),
    totalCosts: serviceCosts.reduce((s, c) => s + (c.total_cost || 0), 0),
  };

  const upcomingOrders = orders
    .filter(o => !['Зданий', 'Скасований'].includes(o.status) && o.due_date)
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
    .slice(0, 8);

  const statCards = [
    { label: 'Всього нарядів', value: stats.total, icon: FileText, color: 'text-primary bg-primary/10' },
    { label: 'В роботі', value: stats.active, icon: Clock, color: 'text-amber-600 bg-amber-100' },
    { label: 'Готові до здачі', value: stats.ready, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-100' },
    { label: 'Прострочені', value: stats.overdue, icon: AlertTriangle, color: 'text-red-600 bg-red-100' },
    { label: 'Чистий прибуток', value: `${stats.totalProfit.toFixed(0)} ₴`, icon: TrendingUp, color: 'text-emerald-600 bg-emerald-100' },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-heading tracking-tight">Дашборд</h1>
        <p className="text-sm text-muted-foreground mt-1">Огляд зуботехнічної лабораторії</p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map(sc => {
          const Icon = sc.icon;
          return (
            <Card key={sc.label} className="overflow-hidden">
              <CardContent className="p-4 md:p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs md:text-sm text-muted-foreground">{sc.label}</p>
                    <p className="text-2xl md:text-3xl font-bold mt-1">{sc.value}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${sc.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Revenue & Profit cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-accent/10 text-accent">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Виручка (здані наряди)</p>
                <p className="text-2xl font-bold">{stats.totalRevenue.toFixed(2)} грн</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-100 text-emerald-600">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Загальна собівартість</p>
                <p className="text-2xl font-bold">{stats.totalCosts.toFixed(2)} грн</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status distribution & upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Розподіл за статусами</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {ORDER_STATUSES.map(status => {
              const count = orders.filter(o => o.status === status).length;
              const pct = orders.length ? (count / orders.length * 100) : 0;
              return (
                <div key={status} className="flex items-center gap-3">
                  <StatusBadge status={status} />
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary/60 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-sm font-medium w-8 text-right">{count}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Upcoming deadlines */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Найближчі дедлайни</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Немає активних нарядів</p>
            ) : (
              <div className="space-y-3">
                {upcomingOrders.map(o => {
                  const isOverdue = isBefore(new Date(o.due_date), new Date());
                  return (
                    <Link to="/orders" key={o.id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{o.patient_name}</p>
                        <p className="text-xs text-muted-foreground">{o.order_number}</p>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <p className={`text-xs font-medium ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {format(new Date(o.due_date), 'd MMM', { locale: uk })}
                        </p>
                        <StatusBadge status={o.status} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}