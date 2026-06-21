import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { FileText, Save, Plus } from 'lucide-react';

export default function InvoiceTemplateSettings() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    company_code: '',
    bank_name: '',
    bank_account: '',
    invoice_title: 'РАХУНОК',
    footer_text: '',
    show_bank_details: true,
    show_company_code: true,
    header_color: '#336699',
    summary_color: '#336699'
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['invoiceTemplates'],
    queryFn: () => base44.entities.InvoiceTemplate.list()
  });

  const template = templates.length > 0 ? templates[0] : null;

  useEffect(() => {
    if (template) {
      setFormData(template);
    }
  }, [template]);

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (template) {
        return base44.entities.InvoiceTemplate.update(template.id, data);
      } else {
        return base44.entities.InvoiceTemplate.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoiceTemplates'] });
    }
  });

  const handleSave = () => {
    saveMutation.mutate(formData);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-heading tracking-tight">Налаштування шаблону рахунку</h1>
        <p className="text-sm text-muted-foreground mt-1">Налаштуйте зовнішній вигляд своїх рахунків</p>
      </div>

      {/* Main form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-4 h-4" /> Інформація компанії
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Company name */}
          <div>
            <Label htmlFor="company_name" className="text-sm font-medium">Назва компанії *</Label>
            <Input
              id="company_name"
              name="company_name"
              value={formData.company_name}
              onChange={handleChange}
              className="mt-1"
              placeholder='ТОВ "IMI.Lab"'
            />
          </div>

          {/* Address */}
          <div>
            <Label htmlFor="company_address" className="text-sm font-medium">Адреса</Label>
            <Input
              id="company_address"
              name="company_address"
              value={formData.company_address}
              onChange={handleChange}
              className="mt-1"
              placeholder="вул. Прикладна, 123, Київ"
            />
          </div>

          {/* Phone and Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="company_phone" className="text-sm font-medium">Телефон</Label>
              <Input
                id="company_phone"
                name="company_phone"
                value={formData.company_phone}
                onChange={handleChange}
                className="mt-1"
                placeholder="+380 66 927 8019"
              />
            </div>
            <div>
              <Label htmlFor="company_email" className="text-sm font-medium">Email</Label>
              <Input
                id="company_email"
                name="company_email"
                value={formData.company_email}
                onChange={handleChange}
                className="mt-1"
                placeholder="info@imi.lab"
              />
            </div>
          </div>

          {/* Code */}
          <div>
            <Label htmlFor="company_code" className="text-sm font-medium">КВЕР / Код компанії</Label>
            <Input
              id="company_code"
              name="company_code"
              value={formData.company_code}
              onChange={handleChange}
              className="mt-1"
              placeholder="12345678"
            />
          </div>

          {/* Bank details */}
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-4">
              <Label className="text-sm font-medium">Реквізити банку</Label>
              <Switch
                checked={formData.show_bank_details}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, show_bank_details: checked }))}
              />
            </div>
            {formData.show_bank_details && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="bank_name" className="text-sm font-medium">Назва банку</Label>
                  <Input
                    id="bank_name"
                    name="bank_name"
                    value={formData.bank_name}
                    onChange={handleChange}
                    className="mt-1"
                    placeholder="ПриватБанк"
                  />
                </div>
                <div>
                  <Label htmlFor="bank_account" className="text-sm font-medium">Номер рахунку</Label>
                  <Input
                    id="bank_account"
                    name="bank_account"
                    value={formData.bank_account}
                    onChange={handleChange}
                    className="mt-1"
                    placeholder="UA123456789..."
                  />
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Document settings */}
      <Card>
        <CardHeader>
          <CardTitle>Вигляд документа</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Invoice title */}
          <div>
            <Label htmlFor="invoice_title" className="text-sm font-medium">Назва документа</Label>
            <Input
              id="invoice_title"
              name="invoice_title"
              value={formData.invoice_title}
              onChange={handleChange}
              className="mt-1"
              placeholder="РАХУНОК"
            />
          </div>

          {/* Colors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="header_color" className="text-sm font-medium">Колір заголовка</Label>
              <div className="flex gap-2 items-end mt-1">
                <Input
                  id="header_color"
                  name="header_color"
                  type="color"
                  value={formData.header_color}
                  onChange={handleChange}
                  className="w-16 h-9 p-1"
                />
                <Input
                  type="text"
                  value={formData.header_color}
                  onChange={(e) => setFormData(prev => ({ ...prev, header_color: e.target.value }))}
                  placeholder="#336699"
                  className="flex-1"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="summary_color" className="text-sm font-medium">Колір суми</Label>
              <div className="flex gap-2 items-end mt-1">
                <Input
                  id="summary_color"
                  name="summary_color"
                  type="color"
                  value={formData.summary_color}
                  onChange={handleChange}
                  className="w-16 h-9 p-1"
                />
                <Input
                  type="text"
                  value={formData.summary_color}
                  onChange={(e) => setFormData(prev => ({ ...prev, summary_color: e.target.value }))}
                  placeholder="#336699"
                  className="flex-1"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div>
            <Label htmlFor="footer_text" className="text-sm font-medium">Додаткова інформація в підвалі</Label>
            <Textarea
              id="footer_text"
              name="footer_text"
              value={formData.footer_text}
              onChange={handleChange}
              className="mt-1"
              placeholder="Додайте будь-яку додаткову інформацію, умови платежу тощо"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Save button */}
      <Button
        onClick={handleSave}
        disabled={saveMutation.isPending || !formData.company_name}
        className="gap-2 bg-primary hover:bg-primary/90"
      >
        <Save className="w-4 h-4" />
        {saveMutation.isPending ? 'Збереження...' : 'Зберегти налаштування'}
      </Button>

      {/* Preview */}
      <Card className="bg-muted/30">
        <CardHeader>
          <CardTitle className="text-sm">Попередній перегляд</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="font-bold text-lg" style={{ color: formData.header_color }}>
            {formData.invoice_title}
          </div>
          <div>
            <div className="font-medium">{formData.company_name}</div>
            {formData.company_address && <div className="text-xs text-muted-foreground">{formData.company_address}</div>}
            {formData.company_phone && <div className="text-xs text-muted-foreground">Телефон: {formData.company_phone}</div>}
            {formData.company_email && <div className="text-xs text-muted-foreground">Email: {formData.company_email}</div>}
          </div>
          {formData.show_company_code && formData.company_code && (
            <div className="text-xs text-muted-foreground">КВЕР: {formData.company_code}</div>
          )}
          {formData.show_bank_details && formData.bank_name && (
            <div className="text-xs text-muted-foreground">
              Банк: {formData.bank_name}
              {formData.bank_account && ` | Рахунок: ${formData.bank_account}`}
            </div>
          )}
          {formData.footer_text && (
            <div className="text-xs text-muted-foreground whitespace-pre-wrap">{formData.footer_text}</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}