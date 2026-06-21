import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import StatusBadge from '@/components/StatusBadge';
import { ORDER_STATUSES } from '@/lib/constants';
import { format } from 'date-fns';
import { uk } from 'date-fns/locale';
import { Calendar, UserRound, Building2, Wrench, Palette, FileText, ImageIcon, Copy, Trash2 } from 'lucide-react';

const PAYMENT_STATUS_STYLES = {
  'Оплачено': 'bg-emerald-100 text-emerald-700',
  'Частково': 'bg-amber-100 text-amber-700',
  'Борг': 'bg-red-100 text-red-700',
};

export default function OrderDetail({ order, open, onClose, onEdit, onDuplicate, isAdmin }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState(order?.status || 'Новий');
  const [paymentStatus, setPaymentStatus] = useState(order?.payment_status || 'Борг');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const statusMutation = useMutation({
    mutationFn: ({ id, newStatus }) => {
      const updates = { status: newStatus };
      if (newStatus === 'В роботі' && !order.start_date) {
        updates.start_date = new Date().toISOString();
      }
      if (newStatus === 'Готовий' && !order.completion_date) {
        updates.completion_date = new Date().toISOString();
      }
      return base44.entities.WorkOrder.update(id, updates);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workOrders'] });
      onClose();
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({ id, newPaymentStatus }) => base44.entities.WorkOrder.update(id, { payment_status: newPaymentStatus }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workOrders'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.WorkOrder.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workOrders'] });
      onClose();
    },
  });

  const handlePaymentStatusChange = (newPaymentStatus) => {
    setPaymentStatus(newPaymentStatus);
    paymentMutation.mutate({ id: order.id, newPaymentStatus });
  };

  if (!order) return null;

  const handleStatusChange = (newStatus) => {
    setStatus(newStatus);
    statusMutation.mutate({ id: order.id, newStatus });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <span className="font-mono text-muted-foreground text-sm">{order.order_number}</span>
            </DialogTitle>
            <StatusBadge status={order.status} />
          </div>
        </DialogHeader>

        <div className="space-y-5">
          {/* Patient info */}
          <div className="bg-muted/50 rounded-lg p-4">
            <h3 className="font-semibold text-lg">{order.patient_name}</h3>
            <div className="flex flex-wrap gap-3 mt-2 text-sm text-muted-foreground">
              {order.patient_age && <span>Вік: {order.patient_age}</span>}
              {order.patient_gender && <span>Стать: {order.patient_gender}</span>}
              {order.tooth_color && (
                <span className="flex items-center gap-1"><Palette className="w-3.5 h-3.5" />Колір: {order.tooth_color}</span>
              )}
            </div>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground text-xs">Клініка</p>
                <p className="font-medium">{order.clinic_name || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <UserRound className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground text-xs">Лікар</p>
                <p className="font-medium">{order.doctor_name || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground text-xs">Технік</p>
                <p className="font-medium">{order.technician_name || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground text-xs">Дедлайн</p>
                <p className="font-medium">
                  {order.due_date ? format(new Date(order.due_date), 'd MMMM yyyy', { locale: uk }) : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Work items */}
          {order.items?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> Специфікація
              </h4>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Послуга</th>
                      <th className="text-left px-3 py-2 font-medium">Зуби</th>
                      <th className="text-right px-3 py-2 font-medium">К-ть</th>
                      <th className="text-right px-3 py-2 font-medium">Сума</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item, idx) => (
                      <tr key={idx} className="border-t">
                        <td className="px-3 py-2">{item.service_name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{item.teeth_numbers || '—'}</td>
                        <td className="px-3 py-2 text-right">{item.quantity}</td>
                        <td className="px-3 py-2 text-right font-medium">{item.total?.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between mt-3 px-1">
                <div>
                  <p className="text-xs text-muted-foreground">Загальна вартість</p>
                  <p className="text-lg font-bold">{order.total_amount?.toFixed(2)} грн</p>
                </div>
                {isAdmin && (
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Оплата техніку</p>
                    <p className="text-lg font-bold text-accent">{order.technician_total_pay?.toFixed(2)} грн</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {order.notes && (
            <div className="bg-muted/30 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Нотатки</p>
              <p className="text-sm">{order.notes}</p>
            </div>
          )}

          {/* Files */}
          {order.file_urls?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4" /> Файли ({order.file_urls.length})
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {order.file_urls.map((url, idx) => (
                  <a key={idx} href={url} target="_blank" rel="noopener noreferrer" className="block">
                    <div className="aspect-square rounded-lg overflow-hidden border hover:border-primary transition-colors">
                      {url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-muted">
                          <FileText className="w-6 h-6 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Status change & actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4 border-t">
            <div className="flex-1">
              <Select value={status} onValueChange={handleStatusChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORDER_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Select value={paymentStatus} onValueChange={handlePaymentStatusChange}>
                <SelectTrigger className={PAYMENT_STATUS_STYLES[paymentStatus]}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Оплачено">✅ Оплачено</SelectItem>
                  <SelectItem value="Частково">🟡 Частково</SelectItem>
                  <SelectItem value="Борг">🔴 Борг</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {isAdmin && onDuplicate && (
              <Button variant="outline" onClick={() => onDuplicate(order)} className="gap-1.5">
                <Copy className="w-4 h-4" /> Копіювати
              </Button>
            )}
            {isAdmin && onEdit && (
              <Button variant="outline" onClick={() => { onClose(); onEdit(order); }}>
                Редагувати
              </Button>
            )}
            {isAdmin && (
              <>
                {!showDeleteConfirm ? (
                  <Button variant="ghost" onClick={() => setShowDeleteConfirm(true)} className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10">
                    <Trash2 className="w-4 h-4" /> Видалити
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <span className="flex items-center text-sm text-destructive">Впевнені?</span>
                    <Button size="sm" variant="destructive" onClick={() => deleteMutation.mutate(order.id)} disabled={deleteMutation.isPending}>
                      {deleteMutation.isPending ? 'Видаляю...' : 'Так, видалити'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setShowDeleteConfirm(false)}>
                      Скасувати
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}