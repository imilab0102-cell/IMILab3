import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import PageHeader from '@/components/PageHeader';
import { Save, AlertCircle, Plus, Trash2 } from 'lucide-react';

const DEFAULT_TOOTH_TYPES = [
  { label: 'К', color: '#3b82f6' },
  { label: 'КМ', color: '#6366f1' },
  { label: 'КК', color: '#8b5cf6' },
  { label: 'Вк', color: '#f59e0b' },
  { label: 'Нк', color: '#f97316' },
  { label: 'Фн', color: '#ef4444' },
  { label: 'Мс', color: '#ec4899' },
  { label: 'КВ', color: '#06b6d4' },
];

export default function OrderSettings() {
   const qc = useQueryClient();
   const [settings, setSettings] = useState([]);
   const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
   const [colorPickerIndex, setColorPickerIndex] = useState(null);
   const [hasChanges, setHasChanges] = useState(false);
   const [newTemplates, setNewTemplates] = useState([]);

  const { data: templates = [] } = useQuery({
    queryKey: ['orderTemplates'],
    queryFn: () => base44.entities.OrderTemplate.list(),
  });

  // Ініціалізація тільки один раз при монтуванні компонента
  useEffect(() => {
    if (settings.length === 0 && templates.length >= 0) {
      const merged = DEFAULT_TOOTH_TYPES.map(dt => {
        const template = templates.find(t => t.color_label === dt.label);
        return {
          label: dt.label,
          title: template?.color_title || dt.label,
          color: dt.color,
          price: template?.price_per_unit || '',
          templateId: template?.id,
        };
      });
      setSettings(merged);
    }
  }, []);

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      const { settings: updatedSettings, newTemplates: newTemps } = data;
      // Видалити старі
      for (const template of templates) {
        await base44.entities.OrderTemplate.delete(template.id);
      }
      // Створити оновлені шаблони
      for (const setting of updatedSettings) {
        if (setting.price) {
          await base44.entities.OrderTemplate.create({
            color_label: setting.label,
            color_title: setting.title,
            color_hex: setting.color,
            price_per_unit: Number(setting.price),
          });
        }
      }
      // Створити нові користувацькі шаблони
      for (const newTemplate of newTemps) {
        if (newTemplate.label && newTemplate.price) {
          await base44.entities.OrderTemplate.create({
            color_label: newTemplate.label,
            color_title: newTemplate.title,
            color_hex: newTemplate.color,
            price_per_unit: Number(newTemplate.price),
          });
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orderTemplates'] });
      setHasChanges(false);
      setNewTemplates([]);
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (templateId) => base44.entities.OrderTemplate.delete(templateId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orderTemplates'] });
      setShowDeleteConfirm(null);
    },
  });

  const handleUpdate = (index, field, value) => {
    const updated = [...settings];
    updated[index][field] = value;
    setSettings(updated);
    setHasChanges(true);
  };

  const handleAddNew = () => {
    setNewTemplates([...newTemplates, {
      label: '',
      title: '',
      color: '#3b82f6',
    }]);
    setHasChanges(true);
  };

  const handleUpdateNew = (index, field, value) => {
    const updated = [...newTemplates];
    updated[index][field] = value;
    setNewTemplates(updated);
    setHasChanges(true);
  };

  const handleRemoveNew = (index) => {
    setNewTemplates(newTemplates.filter((_, i) => i !== index));
    setHasChanges(true);
  };

  const handleSave = () => {
    saveMutation.mutate({ settings, newTemplates });
  };

  return (
    <div>
      <PageHeader
        title="Шаблони нарядів"
        subtitle="Управління шаблонами типів зубів, кольорів та цін"
        onAdd={handleAddNew}
        addLabel="Додати шаблон"
      />

      {/* Шаблони */}
      {templates.length > 0 && (
        <div className="mb-8 max-w-3xl">
          <h2 className="text-lg font-semibold mb-3">Активні шаблони ({templates.length})</h2>
          <div className="space-y-2 bg-blue-50 border border-blue-200 rounded-lg p-4">
            {templates.map(t => (
              <div key={t.id} className="flex items-center justify-between text-sm p-2 bg-white rounded border border-gray-200">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-6 h-6 rounded" style={{ backgroundColor: t.color_hex || '#ccc' }} />
                  <div>
                    <span className="font-medium">{t.color_label}</span>
                    <span className="text-gray-500 ml-2">→ {t.color_title}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-gray-700">{t.price_per_unit}₴</span>
                  <button
                    onClick={() => setShowDeleteConfirm(t.id)}
                    className="px-2 py-1 text-red-600 hover:bg-red-100 rounded text-xs font-medium"
                  >
                    Видалити
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Підтвердження видалення */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-4 shadow-lg max-w-sm">
            <p className="font-semibold mb-4">Видалити шаблон?</p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="flex-1 px-3 py-2 border rounded text-sm hover:bg-gray-100"
              >
                Скасувати
              </button>
              <button
                onClick={() => deleteTemplateMutation.mutate(showDeleteConfirm)}
                disabled={deleteTemplateMutation.isPending}
                className="flex-1 px-3 py-2 bg-red-600 text-white rounded text-sm hover:bg-red-700 disabled:opacity-50"
              >
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 max-w-3xl">
        {settings.map((item, index) => (
          <Card key={item.label}>
            <CardContent className="pt-4">
              <div className="flex items-end gap-4">
                <div className="relative flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setColorPickerIndex(colorPickerIndex === index ? null : index)}
                    className="w-12 h-12 rounded-lg shadow-sm hover:ring-2 hover:ring-primary transition-all cursor-pointer"
                    style={{ backgroundColor: item.color }}
                    title="Натисніть, щоб змінити колір"
                  />
                  {colorPickerIndex === index && (
                    <div className="absolute top-14 left-0 z-10 p-3 bg-white rounded-lg shadow-lg border">
                      <input
                        type="color"
                        value={item.color}
                        onChange={(e) => handleUpdate(index, 'color', e.target.value)}
                        className="w-16 h-16 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
                <div className="flex-1 grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                      Код
                    </label>
                    <div className="text-lg font-bold">{item.label}</div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                      Назва типу
                    </label>
                    <Input
                      value={item.title}
                      onChange={(e) => handleUpdate(index, 'title', e.target.value)}
                      placeholder="Коронка"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                      Ціна за одиницю (₴)
                    </label>
                    <Input
                      value={item.price}
                      onChange={(e) => handleUpdate(index, 'price', e.target.value)}
                      placeholder="0.00"
                      className="text-sm font-semibold"
                    />
                  </div>
                </div>
                {item.price && item.templateId && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(item.templateId)}
                    className="text-red-600 hover:bg-red-100 rounded p-2 transition-colors"
                    title="Видалити шаблон"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                </div>
            </CardContent>
          </Card>
        ))}

        {newTemplates.map((item, index) => (
          <Card key={`new-${index}`} className="border-dashed border-2 border-blue-200 bg-blue-50">
            <CardContent className="pt-4">
              <div className="flex items-end gap-4">
                <div className="relative flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setColorPickerIndex(`new-${index}` === `new-${index}` ? null : `new-${index}`)}
                    className="w-12 h-12 rounded-lg shadow-sm hover:ring-2 hover:ring-primary transition-all cursor-pointer"
                    style={{ backgroundColor: item.color }}
                    title="Натисніть, щоб змінити колір"
                  />
                  {colorPickerIndex === `new-${index}` && (
                    <div className="absolute top-14 left-0 z-10 p-3 bg-white rounded-lg shadow-lg border">
                      <input
                        type="color"
                        value={item.color}
                        onChange={(e) => handleUpdateNew(index, 'color', e.target.value)}
                        className="w-16 h-16 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
                <div className="flex-1 grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                      Код *
                    </label>
                    <Input
                      value={item.label}
                      onChange={(e) => handleUpdateNew(index, 'label', e.target.value)}
                      placeholder="Вн"
                      className="text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                      Назва типу *
                    </label>
                    <Input
                      value={item.title}
                      onChange={(e) => handleUpdateNew(index, 'title', e.target.value)}
                      placeholder="Винір"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                      Ціна за одиницю (₴) *
                    </label>
                    <Input
                      value={item.price}
                      onChange={(e) => handleUpdateNew(index, 'price', e.target.value)}
                      placeholder="0.00"
                      className="text-sm font-semibold"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveNew(index)}
                  className="text-red-600 hover:bg-red-100 rounded p-2"
                  title="Видалити шаблон"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>



      <div className="mt-6 flex gap-2">
        {hasChanges && (
          <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 px-4 py-2 rounded-lg border border-amber-200">
            <AlertCircle className="w-4 h-4" />
            Є незбережені зміни
          </div>
        )}
        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending || !hasChanges}
          size="lg"
          className="gap-2"
        >
          <Save className="w-4 h-4" />
          {saveMutation.isPending ? 'Зберігаю...' : 'Зберегти'}
        </Button>
      </div>
    </div>
  );
}