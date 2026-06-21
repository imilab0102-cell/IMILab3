import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { LayoutGrid, List, Search, X, Download } from 'lucide-react';
import { generateOrderNumber, ORDER_STATUSES, WORK_CATEGORIES } from '@/lib/constants';
import PageHeader from '@/components/PageHeader';
import KanbanBoard from '@/components/orders/KanbanBoard';
import OrderCard from '@/components/orders/OrderCard';
import OrderForm from '@/components/orders/OrderForm';
import OrderDetail from '@/components/orders/OrderDetail';

export default function Orders() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [view, setView] = useState('kanban');
  const [search, setSearch] = useState('');
  const [filterClinic, setFilterClinic] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const qc = useQueryClient();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['workOrders'],
    queryFn: () => base44.entities.WorkOrder.list('-created_date'),
  });

  const { data: clinics = [] } = useQuery({
    queryKey: ['clinics'],
    queryFn: () => base44.entities.Clinic.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (editing?.id) {
        return base44.entities.WorkOrder.update(editing.id, data);
      }
      return base44.entities.WorkOrder.create({ ...data, order_number: generateOrderNumber() });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workOrders'] });
      setFormOpen(false);
      setEditing(null);
    },
  });

  const backupMutation = useMutation({
    mutationFn: () => base44.functions.invoke('backupData', {}),
    onSuccess: (response) => {
      const dataStr = JSON.stringify(response.data, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });

  const filteredOrders = useMemo(() => orders.filter(o => {
    if (search) {
      const q = search.toLowerCase();
      const matchSearch = (
        o.patient_name?.toLowerCase().includes(q) ||
        o.order_number?.toLowerCase().includes(q) ||
        o.doctor_name?.toLowerCase().includes(q) ||
        o.clinic_name?.toLowerCase().includes(q) ||
        o.technician_name?.toLowerCase().includes(q)
      );
      if (!matchSearch) return false;
    }
    if (filterClinic && o.clinic_id !== filterClinic) return false;
    if (filterStatus && o.status !== filterStatus) return false;
    if (filterDate && o.creation_date?.slice(0, 10) !== filterDate) return false;
    if (filterCategory && !o.items?.some(i => i.category === filterCategory)) return false;
    return true;
  }), [orders, search, filterClinic, filterStatus, filterDate, filterCategory]);

  const hasFilters = search || filterClinic || filterStatus || filterDate || filterCategory;
  const clearFilters = () => { setSearch(''); setFilterClinic(''); setFilterStatus(''); setFilterDate(''); setFilterCategory(''); };

  const handleEdit = (order) => {
    setEditing(order);
    setFormOpen(true);
  };

  const handleDuplicate = (order) => {
    const { id, order_number, created_date, updated_date, creation_date, due_date, status, start_date, completion_date, ...rest } = order;
    setEditing({ ...rest, due_date: '', status: 'Новий' });
    setFormOpen(true);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Наряди-замовлення"
          subtitle={`${orders.length} нарядів`}
          onAdd={() => { setEditing(null); setFormOpen(true); }}
          addLabel="Новий наряд"
        />
        {isAdmin && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => backupMutation.mutate()}
            disabled={backupMutation.isPending}
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            {backupMutation.isPending ? 'Резервна копія...' : 'Резервна копія'}
          </Button>
        )}
      </div>

      {/* Filters bar */}
      <div className="flex flex-col gap-3 mb-6">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Пошук по пацієнту, лікарю, клініці..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Tabs value={view} onValueChange={setView} className="hidden md:block shrink-0">
            <TabsList>
              <TabsTrigger value="kanban" className="gap-1.5"><LayoutGrid className="w-4 h-4" />Канбан</TabsTrigger>
              <TabsTrigger value="list" className="gap-1.5"><List className="w-4 h-4" />Список</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Extra filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <Select value={filterClinic} onValueChange={setFilterClinic}>
            <SelectTrigger className="h-8 text-xs w-44">
              <SelectValue placeholder="Всі клініки" />
            </SelectTrigger>
            <SelectContent>
              {clinics.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-8 text-xs w-36">
              <SelectValue placeholder="Всі статуси" />
            </SelectTrigger>
            <SelectContent>
              {ORDER_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="h-8 text-xs w-44">
              <SelectValue placeholder="Всі види робіт" />
            </SelectTrigger>
            <SelectContent>
              {WORK_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>

          <Input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="h-8 text-xs w-36"
            title="Дата створення"
          />

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 gap-1 text-xs text-muted-foreground">
              <X className="w-3 h-3" /> Скинути
            </Button>
          )}

          {hasFilters && (
            <span className="text-xs text-muted-foreground ml-auto">
              Знайдено: {filteredOrders.length}
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
        </div>
      ) : view === 'kanban' ? (
        <KanbanBoard orders={filteredOrders} onOrderClick={setSelectedOrder} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOrders.map(order => (
            <OrderCard key={order.id} order={order} onClick={setSelectedOrder} />
          ))}
          {filteredOrders.length === 0 && (
            <p className="col-span-full text-center text-muted-foreground py-12">Нарядів не знайдено</p>
          )}
        </div>
      )}

      {/* Order detail modal */}
      {selectedOrder && (
        <OrderDetail
          order={selectedOrder}
          open={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onEdit={isAdmin ? handleEdit : undefined}
          onDuplicate={isAdmin ? (order) => { setSelectedOrder(null); handleDuplicate(order); } : undefined}
          isAdmin={isAdmin}
        />
      )}

      {/* Create/Edit form modal */}
      <Dialog open={formOpen} onOpenChange={(v) => { if (!v) { setFormOpen(false); setEditing(null); } }}>
        <DialogContent className="max-w-5xl w-full p-0 overflow-hidden max-h-[95vh] overflow-y-auto">
          <DialogHeader className="px-5 pt-4 pb-0">
            <DialogTitle className="text-base font-semibold">
              {editing?.id ? 'Редагувати наряд' : editing ? 'Копія наряду' : 'Новий наряд'}
            </DialogTitle>
          </DialogHeader>
          <OrderForm
            order={editing}
            onSubmit={(data) => saveMutation.mutate(data)}
            onCancel={() => { setFormOpen(false); setEditing(null); }}
            isSubmitting={saveMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}