import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2, Plus } from 'lucide-react';
import PageHeader from '@/components/PageHeader';

const DEFAULT_CATEGORIES = ['Металокераміка', 'Безметалова кераміка', 'Знімне протезування', 'Ортодонтія', 'CAD/CAM', 'Інше'];

const loadCategories = () => {
  try {
    const saved = localStorage.getItem('priceListCategories');
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  } catch { return DEFAULT_CATEGORIES; }
};

const saveCategories = (cats) => {
  localStorage.setItem('priceListCategories', JSON.stringify(cats));
};

export default function PriceList() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', category: '', price_currency: 'UAH', client_price: '', material_cost: '', technician_pay: '' });
  const [categories, setCategories] = useState(loadCategories);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showNewCategory, setShowNewCategory] = useState(false);
  const qc = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['priceItems'],
    queryFn: () => base44.entities.PriceItem.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const clean = {
        name: data.name,
        category: data.category,
        price_currency: data.price_currency,
        client_price: Number(data.client_price) || 0,
        material_cost: Number(data.material_cost) || 0,
        technician_pay: Number(data.technician_pay) || 0,
      };
      return editing ? base44.entities.PriceItem.update(editing.id, clean) : base44.entities.PriceItem.create(clean);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['priceItems'] }); closeDialog(); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PriceItem.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['priceItems'] }),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setForm({ name: '', category: '', price_currency: 'UAH', client_price: '', material_cost: '', technician_pay: '' }); };
  const openEdit = (item) => {
    setEditing(item);
    setForm({ 
      name: item.name, 
      category: item.category || '', 
      price_currency: item.price_currency || 'UAH', 
      client_price: item.client_price != null ? item.client_price.toString() : '', 
      material_cost: (item.material_cost ?? 0).toString(), 
      technician_pay: (item.technician_pay ?? 0).toString() 
    });
    setOpen(true);
  };

  const formatPrice = (price, currency) => {
    if (price == null) return '—';
    const symbols = { UAH: '₴', USD: '$', EUR: '€' };
    const sym = symbols[currency] || '₴';
    return `${sym} ${Number(price).toFixed(2)}`;
  };

  const addCategory = () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed || categories.includes(trimmed)) return;
    const updated = [...categories, trimmed];
    setCategories(updated);
    saveCategories(updated);
    setForm({ ...form, category: trimmed });
    setNewCategoryInput('');
    setShowNewCategory(false);
  };

  const allCategories = useMemo(() => {
    // also include categories from existing items that might not be in the list
    const fromItems = items.map(i => i.category).filter(Boolean);
    const merged = [...new Set([...categories, ...fromItems])];
    return merged;
  }, [categories, items]);

  const itemsByCategory = useMemo(() => {
    const map = {};
    allCategories.forEach(c => { map[c] = []; });
    items.forEach(item => {
      const cat = item.category || 'Інше';
      if (!map[cat]) map[cat] = [];
      map[cat].push(item);
    });
    return map;
  }, [items, allCategories]);

  return (
    <div>
      <PageHeader title="Прайс-лист" subtitle={`${items.length} послуг`} onAdd={() => setOpen(true)} addLabel="Додати послугу" />

      <div className="space-y-4">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => (
            <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />
          ))
        ) : items.length === 0 ? (
          <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground">Прайс-лист порожній</div>
        ) : (
          allCategories.filter(cat => itemsByCategory[cat]?.length > 0).map(cat => (
            <div key={cat} className="rounded-xl border bg-card overflow-hidden">
              <div className="px-4 py-3 bg-muted/50 border-b flex items-center gap-2">
                <Badge variant="secondary" className="text-sm font-semibold">{cat}</Badge>
                <span className="text-xs text-muted-foreground">{itemsByCategory[cat].length} послуг</span>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/20">
                      <TableHead>Послуга</TableHead>
                      <TableHead className="text-right">Ціна клієнту</TableHead>
                      <TableHead className="text-right">Витрати матеріалу</TableHead>
                      <TableHead className="text-right">Оплата техніку (грн)</TableHead>
                      <TableHead className="w-20"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {itemsByCategory[cat].map(item => (
                      <TableRow key={item.id} className="group">
                         <TableCell className="font-medium">{item.name}</TableCell>
                         <TableCell className="text-right font-semibold">
                           {formatPrice(item.client_price, item.price_currency)}
                           {item.price_currency && item.price_currency !== 'UAH' && (
                             <span className="ml-1.5 text-xs font-normal text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{item.price_currency}</span>
                           )}
                         </TableCell>
                         <TableCell className="text-right">{formatPrice(item.material_cost ?? 0, item.price_currency)}</TableCell>
                         <TableCell className="text-right">{`₴ ${Number(item.technician_pay ?? 0).toFixed(2)}`}</TableCell>
                        <TableCell>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(item)}><Pencil className="w-3.5 h-3.5" /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate(item.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Редагувати послугу' : 'Нова послуга'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); if (!form.category) return; saveMutation.mutate(form); }} className="space-y-4">
            <div>
              <Label>Назва послуги *</Label>
              <Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
            </div>
            <div>
              <Label>Категорія *</Label>
              <div className="flex gap-2">
                <Select value={form.category} onValueChange={v => { if (v === '__new__') { setShowNewCategory(true); } else { setForm({...form, category: v}); setShowNewCategory(false); } }}>
                  <SelectTrigger className={!form.category ? 'border-destructive' : ''}><SelectValue placeholder="Оберіть категорію" /></SelectTrigger>
                  <SelectContent>
                    {allCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    <SelectItem value="__new__" className="text-primary font-medium">+ Нова категорія...</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {showNewCategory && (
                <div className="flex gap-2 mt-2">
                  <Input
                    value={newCategoryInput}
                    onChange={e => setNewCategoryInput(e.target.value)}
                    placeholder="Назва нової категорії"
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
                    autoFocus
                  />
                  <Button type="button" size="sm" onClick={addCategory} disabled={!newCategoryInput.trim()}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              )}
              {!form.category && <p className="text-xs text-destructive mt-1">Оберіть категорію</p>}
            </div>
            <div>
              <Label>Валюта ціни *</Label>
              <div className="flex gap-1 mt-1">
                {['UAH', 'USD', 'EUR'].map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({...form, price_currency: c})}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${
                      form.price_currency === c
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-input hover:bg-muted'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Ціна клієнту ({form.price_currency}) *</Label>
                <Input type="number" min="0" step="0.01" value={form.client_price} onChange={e => setForm({...form, client_price: e.target.value})} required />
              </div>
              <div>
                <Label>Витрати матеріалу ({form.price_currency})</Label>
                <Input type="number" min="0" step="0.01" value={form.material_cost} onChange={e => setForm({...form, material_cost: e.target.value})} />
              </div>
            </div>
            <div>
              <Label>Оплата техніку (грн)</Label>
              <Input type="number" min="0" step="0.01" value={form.technician_pay} onChange={e => setForm({...form, technician_pay: e.target.value})} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeDialog}>Скасувати</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Збереження...' : 'Зберегти'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}