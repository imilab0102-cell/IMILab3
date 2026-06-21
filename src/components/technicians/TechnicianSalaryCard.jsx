import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Wrench, Phone, Pencil, Trash2, Plus, DollarSign } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function TechnicianSalaryCard({ technician, onEdit, onDelete, onServices }) {
  const [salaryDialogOpen, setSalaryDialogOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [calculatedSalary, setCalculatedSalary] = useState(null);

  const calculateSalary = () => {
    if (!startDate || !endDate) return;
    
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start > end) {
      alert('Дата початку повинна бути раніше дати завершення');
      return;
    }

    // Розраховуємо загальну зарплату техніка за період
    // На основі кількості послуг та їхньої оплати
    const totalPay = (technician.services || []).reduce((sum, service) => {
      return sum + (service.technician_pay || 0);
    }, 0);

    setCalculatedSalary({
      startDate,
      endDate,
      totalPay,
      serviceCount: (technician.services || []).length,
      period: `${start.toLocaleDateString('uk-UA')} - ${end.toLocaleDateString('uk-UA')}`
    });
  };

  return (
    <>
      <Card className="group hover:shadow-md transition-shadow">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Wrench className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-semibold">{technician.full_name}</h3>
                {technician.specialization && <Badge variant="secondary" className="mt-1">{technician.specialization}</Badge>}
                {technician.phone && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    <Phone className="w-3.5 h-3.5" />{technician.phone}
                  </p>
                )}
                {technician.services && technician.services.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    📋 {technician.services.length} послуг
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSalaryDialogOpen(true)} title="Розрахувати зарплату">
                <DollarSign className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onServices(technician)}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(technician)}>
                <Pencil className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => onDelete(technician.id)}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={salaryDialogOpen} onOpenChange={setSalaryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Розрахунок зарплати - {technician.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Дата початку</Label>
              <Input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Дата завершення</Label>
              <Input 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            {technician.services && technician.services.length > 0 && (
              <div className="border-t pt-4">
                <Label className="font-semibold mb-2 block">Послуги техніка</Label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {technician.services.map((s, idx) => (
                    <div key={idx} className="bg-muted p-2 rounded text-sm flex justify-between">
                      <span>{s.service_name}</span>
                      <span className="font-semibold">{s.technician_pay} грн</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {calculatedSalary && (
              <div className="border-t pt-4 bg-green-50 p-3 rounded-lg">
                <div className="text-sm text-muted-foreground mb-2">{calculatedSalary.period}</div>
                <div className="text-2xl font-bold text-green-700">{calculatedSalary.totalPay} грн</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {calculatedSalary.serviceCount} послуг
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSalaryDialogOpen(false)}>Закрити</Button>
              <Button onClick={calculateSalary}>Розрахувати</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}