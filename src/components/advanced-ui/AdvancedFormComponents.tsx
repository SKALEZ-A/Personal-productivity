import React, { useState, useEffect, useRef, useCallback } from 'react';

export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'textarea' | 'select' | 'multiselect' | 'checkbox' | 'radio' | 'date' | 'time' | 'datetime' | 'file' | 'autocomplete' | 'slider' | 'rating' | 'color' | 'tags';
  value?: any;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  validation?: ValidationRule[];
  options?: SelectOption[];
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  accept?: string;
  multiple?: boolean;
  autocomplete?: boolean;
  autocompleteSource?: (query: string) => Promise<any[]>;
  dependencies?: string[];
  conditional?: (formData: any) => boolean;
}

export interface SelectOption {
  value: any;
  label: string;
  disabled?: boolean;
  group?: string;
}

export interface ValidationRule {
  type: 'required' | 'email' | 'min' | 'max' | 'pattern' | 'custom';
  value?: any;
  message: string;
  validator?: (value: any, formData?: any) => boolean;
}

export interface FormSection {
  title?: string;
  description?: string;
  fields: FormField[];
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

export interface AdvancedFormProps {
  sections: FormSection[];
  initialData?: Record<string, any>;
  onSubmit: (data: Record<string, any>) => void | Promise<void>;
  onChange?: (data: Record<string, any>, fieldName: string) => void;
  onValidationChange?: (errors: Record<string, string[]>) => void;
  layout?: 'vertical' | 'horizontal' | 'inline';
  size?: 'small' | 'medium' | 'large';
  submitButtonText?: string;
  resetButtonText?: string;
  showReset?: boolean;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

export const AdvancedForm: React.FC<AdvancedFormProps> = ({
  sections,
  initialData = {},
  onSubmit,
  onChange,
  onValidationChange,
  layout = 'vertical',
  size = 'medium',
  submitButtonText = 'Submit',
  resetButtonText = 'Reset',
  showReset = true,
  loading = false,
  disabled = false,
  className = ''
}) => {
  const [formData, setFormData] = useState<Record<string, any>>(initialData);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [collapsedSections, setCollapsedSections] = useState<Set<number>>(new Set());
  const [autocompleteCache, setAutocompleteCache] = useState<Map<string, any[]>>(new Map());

  useEffect(() => {
    setFormData(initialData);
  }, [initialData]);

  useEffect(() => {
    onValidationChange?.(errors);
  }, [errors, onValidationChange]);

  const validateField = useCallback((field: FormField, value: any, formData: Record<string, any>): string[] => {
    const fieldErrors: string[] = [];

    if (field.required && (!value || (Array.isArray(value) && value.length === 0))) {
      fieldErrors.push(`${field.label} is required`);
    }

    if (value && field.validation) {
      for (const rule of field.validation) {
        switch (rule.type) {
          case 'required':
            if (!value || (Array.isArray(value) && value.length === 0)) {
              fieldErrors.push(rule.message);
            }
            break;
          case 'email':
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
              fieldErrors.push(rule.message);
            }
            break;
          case 'min':
            if (typeof value === 'number' && value < rule.value) {
              fieldErrors.push(rule.message);
            }
            if (typeof value === 'string' && value.length < rule.value) {
              fieldErrors.push(rule.message);
            }
            break;
          case 'max':
            if (typeof value === 'number' && value > rule.value) {
              fieldErrors.push(rule.message);
            }
            if (typeof value === 'string' && value.length > rule.value) {
              fieldErrors.push(rule.message);
            }
            break;
          case 'pattern':
            const regex = new RegExp(rule.value);
            if (!regex.test(value)) {
              fieldErrors.push(rule.message);
            }
            break;
          case 'custom':
            if (rule.validator && !rule.validator(value, formData)) {
              fieldErrors.push(rule.message);
            }
            break;
        }
      }
    }

    return fieldErrors;
  }, []);

  const validateForm = useCallback((data: Record<string, any>): Record<string, string[]> => {
    const allErrors: Record<string, string[]> = {};

    sections.forEach(section => {
      section.fields.forEach(field => {
        if (field.conditional && !field.conditional(data)) {
          return; // Skip conditional fields that don't meet conditions
        }

        const value = data[field.name];
        const fieldErrors = validateField(field, value, data);

        if (fieldErrors.length > 0) {
          allErrors[field.name] = fieldErrors;
        }
      });
    });

    return allErrors;
  }, [sections, validateField]);

  const handleFieldChange = (fieldName: string, value: any) => {
    const newFormData = { ...formData, [fieldName]: value };
    setFormData(newFormData);

    // Validate field if it's been touched
    if (touched.has(fieldName)) {
      const field = findFieldByName(fieldName);
      if (field) {
        const fieldErrors = validateField(field, value, newFormData);
        setErrors(prev => ({
          ...prev,
          [fieldName]: fieldErrors
        }));
      }
    }

    onChange?.(newFormData, fieldName);
  };

  const handleFieldBlur = (fieldName: string) => {
    setTouched(prev => new Set(prev).add(fieldName));

    const field = findFieldByName(fieldName);
    if (field) {
      const fieldErrors = validateField(field, formData[fieldName], formData);
      setErrors(prev => ({
        ...prev,
        [fieldName]: fieldErrors
      }));
    }
  };

  const findFieldByName = (name: string): FormField | null => {
    for (const section of sections) {
      const field = section.fields.find(f => f.name === name);
      if (field) return field;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Mark all fields as touched
    const allFieldNames = sections.flatMap(s => s.fields.map(f => f.name));
    setTouched(new Set(allFieldNames));

    // Validate entire form
    const formErrors = validateForm(formData);
    setErrors(formErrors);

    if (Object.keys(formErrors).length === 0) {
      try {
        await onSubmit(formData);
      } catch (error) {
        console.error('Form submission error:', error);
      }
    }
  };

  const handleReset = () => {
    setFormData(initialData);
    setErrors({});
    setTouched(new Set());
  };

  const toggleSection = (sectionIndex: number) => {
    setCollapsedSections(prev => {
      const newCollapsed = new Set(prev);
      if (newCollapsed.has(sectionIndex)) {
        newCollapsed.delete(sectionIndex);
      } else {
        newCollapsed.add(sectionIndex);
      }
      return newCollapsed;
    });
  };

  return (
    <form
      className={`advanced-form advanced-form-${layout} advanced-form-${size} ${className}`}
      onSubmit={handleSubmit}
    >
      {sections.map((section, sectionIndex) => {
        const isCollapsed = collapsedSections.has(sectionIndex);
        const shouldShowSection = !section.defaultCollapsed || !isCollapsed;

        return (
          <div key={sectionIndex} className={`form-section ${isCollapsed ? 'collapsed' : ''}`}>
            {section.title && (
              <div
                className="section-header"
                onClick={() => section.collapsible && toggleSection(sectionIndex)}
              >
                <h3 className="section-title">{section.title}</h3>
                {section.collapsible && (
                  <span className="section-toggle">
                    {isCollapsed ? '▶' : '▼'}
                  </span>
                )}
              </div>
            )}

            {section.description && (
              <p className="section-description">{section.description}</p>
            )}

            {shouldShowSection && (
              <div className="section-fields">
                {section.fields.map(field => {
                  if (field.conditional && !field.conditional(formData)) {
                    return null;
                  }

                  return (
                    <FormFieldComponent
                      key={field.name}
                      field={field}
                      value={formData[field.name]}
                      error={errors[field.name]}
                      onChange={(value) => handleFieldChange(field.name, value)}
                      onBlur={() => handleFieldBlur(field.name)}
                      disabled={disabled || field.disabled}
                      autocompleteCache={autocompleteCache}
                      setAutocompleteCache={setAutocompleteCache}
                    />
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <div className="form-actions">
        <button
          type="submit"
          className="form-submit-button"
          disabled={loading || disabled}
        >
          {loading ? 'Submitting...' : submitButtonText}
        </button>

        {showReset && (
          <button
            type="button"
            className="form-reset-button"
            onClick={handleReset}
            disabled={loading || disabled}
          >
            {resetButtonText}
          </button>
        )}
      </div>
    </form>
  );
};

interface FormFieldComponentProps {
  field: FormField;
  value: any;
  error?: string[];
  onChange: (value: any) => void;
  onBlur: () => void;
  disabled: boolean;
  autocompleteCache: Map<string, any[]>;
  setAutocompleteCache: (cache: Map<string, any[]>) => void;
}

const FormFieldComponent: React.FC<FormFieldComponentProps> = ({
  field,
  value,
  error,
  onChange,
  onBlur,
  disabled,
  autocompleteCache,
  setAutocompleteCache
}) => {
  const [autocompleteResults, setAutocompleteResults] = useState<any[]>([]);
  const [autocompleteLoading, setAutocompleteLoading] = useState(false);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const autocompleteRef = useRef<HTMLDivElement>(null);

  const handleAutocompleteSearch = async (query: string) => {
    if (!field.autocompleteSource || query.length < 2) {
      setAutocompleteResults([]);
      setShowAutocomplete(false);
      return;
    }

    setAutocompleteLoading(true);

    try {
      const cacheKey = `${field.name}:${query}`;
      let results = autocompleteCache.get(cacheKey);

      if (!results) {
        results = await field.autocompleteSource(query);
        setAutocompleteCache(new Map(autocompleteCache.set(cacheKey, results)));
      }

      setAutocompleteResults(results);
      setShowAutocomplete(true);
    } catch (error) {
      console.error('Autocomplete error:', error);
      setAutocompleteResults([]);
    } finally {
      setAutocompleteLoading(false);
    }
  };

  const renderField = () => {
    const baseProps = {
      id: field.name,
      name: field.name,
      placeholder: field.placeholder,
      disabled,
      required: field.required,
      onBlur,
      className: error ? 'field-error' : ''
    };

    switch (field.type) {
      case 'text':
      case 'email':
      case 'password':
        return (
          <input
            {...baseProps}
            type={field.type}
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
          />
        );

      case 'number':
        return (
          <input
            {...baseProps}
            type="number"
            value={value || ''}
            min={field.min}
            max={field.max}
            step={field.step}
            onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          />
        );

      case 'textarea':
        return (
          <textarea
            {...baseProps}
            value={value || ''}
            rows={field.rows || 3}
            onChange={(e) => onChange(e.target.value)}
          />
        );

      case 'select':
        return (
          <select
            {...baseProps}
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
          >
            <option value="">Select {field.label}</option>
            {field.options?.map(option => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))}
          </select>
        );

      case 'multiselect':
        return (
          <select
            {...baseProps}
            multiple
            value={value || []}
            onChange={(e) => {
              const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
              onChange(selectedOptions);
            }}
          >
            {field.options?.map(option => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))}
          </select>
        );

      case 'checkbox':
        return (
          <label className="checkbox-label">
            <input
              {...baseProps}
              type="checkbox"
              checked={value || false}
              onChange={(e) => onChange(e.target.checked)}
            />
            <span className="checkbox-text">{field.label}</span>
          </label>
        );

      case 'radio':
        return (
          <div className="radio-group">
            {field.options?.map(option => (
              <label key={option.value} className="radio-label">
                <input
                  {...baseProps}
                  type="radio"
                  value={option.value}
                  checked={value === option.value}
                  onChange={(e) => onChange(option.value)}
                />
                <span className="radio-text">{option.label}</span>
              </label>
            ))}
          </div>
        );

      case 'date':
      case 'time':
      case 'datetime':
        return (
          <input
            {...baseProps}
            type={field.type === 'datetime' ? 'datetime-local' : field.type}
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
          />
        );

      case 'file':
        return (
          <input
            {...baseProps}
            type="file"
            accept={field.accept}
            multiple={field.multiple}
            onChange={(e) => {
              const files = e.target.files;
              if (field.multiple) {
                onChange(Array.from(files || []));
              } else {
                onChange(files?.[0] || null);
              }
            }}
          />
        );

      case 'autocomplete':
        return (
          <div className="autocomplete-container" ref={autocompleteRef}>
            <input
              {...baseProps}
              type="text"
              value={value || ''}
              onChange={(e) => {
                onChange(e.target.value);
                handleAutocompleteSearch(e.target.value);
              }}
              onFocus={() => value && handleAutocompleteSearch(value)}
            />
            {autocompleteLoading && (
              <div className="autocomplete-loading">Loading...</div>
            )}
            {showAutocomplete && autocompleteResults.length > 0 && (
              <div className="autocomplete-dropdown">
                {autocompleteResults.map((result, index) => (
                  <div
                    key={index}
                    className="autocomplete-item"
                    onClick={() => {
                      onChange(result);
                      setShowAutocomplete(false);
                    }}
                  >
                    {typeof result === 'string' ? result : result.label || result.name || result}
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'slider':
        return (
          <div className="slider-container">
            <input
              {...baseProps}
              type="range"
              value={value || field.min || 0}
              min={field.min || 0}
              max={field.max || 100}
              step={field.step || 1}
              onChange={(e) => onChange(parseFloat(e.target.value))}
            />
            <span className="slider-value">{value || field.min || 0}</span>
          </div>
        );

      case 'rating':
        return (
          <div className="rating-container">
            {[1, 2, 3, 4, 5].map(star => (
              <span
                key={star}
                className={`rating-star ${star <= (value || 0) ? 'active' : ''}`}
                onClick={() => onChange(star)}
              >
                ★
              </span>
            ))}
          </div>
        );

      case 'color':
        return (
          <input
            {...baseProps}
            type="color"
            value={value || '#000000'}
            onChange={(e) => onChange(e.target.value)}
          />
        );

      case 'tags':
        const tags = Array.isArray(value) ? value : [];
        const [tagInput, setTagInput] = useState('');

        return (
          <div className="tags-container">
            <div className="tags-list">
              {tags.map((tag: string, index: number) => (
                <span key={index} className="tag">
                  {tag}
                  <button
                    type="button"
                    className="tag-remove"
                    onClick={() => {
                      const newTags = tags.filter((_, i) => i !== index);
                      onChange(newTags);
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <input
              type="text"
              placeholder="Add tag..."
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && tagInput.trim()) {
                  e.preventDefault();
                  onChange([...tags, tagInput.trim()]);
                  setTagInput('');
                }
              }}
            />
          </div>
        );

      default:
        return (
          <input
            {...baseProps}
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
          />
        );
    }
  };

  return (
    <div className={`form-field form-field-${field.type}`}>
      <label htmlFor={field.name} className="field-label">
        {field.label}
        {field.required && <span className="required-indicator">*</span>}
      </label>

      <div className="field-input-container">
        {renderField()}
      </div>

      {error && error.length > 0 && (
        <div className="field-errors">
          {error.map((err, index) => (
            <span key={index} className="field-error">{err}</span>
          ))}
        </div>
      )}
    </div>
  );
};

export interface WizardFormProps extends Omit<AdvancedFormProps, 'sections'> {
  steps: FormSection[];
  currentStep: number;
  onStepChange: (step: number) => void;
  showStepIndicator?: boolean;
  allowBackNavigation?: boolean;
  validateStep?: (stepIndex: number, data: Record<string, any>) => boolean;
}

export const WizardForm: React.FC<WizardFormProps> = ({
  steps,
  currentStep,
  onStepChange,
  showStepIndicator = true,
  allowBackNavigation = true,
  validateStep,
  ...formProps
}) => {
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  const canGoToStep = (stepIndex: number): boolean => {
    if (stepIndex === currentStep) return true;
    if (stepIndex < currentStep) return allowBackNavigation;
    if (stepIndex === currentStep + 1) return completedSteps.has(currentStep);
    return false;
  };

  const handleStepChange = (stepIndex: number) => {
    if (canGoToStep(stepIndex)) {
      onStepChange(stepIndex);
    }
  };

  const handleStepSubmit = async (data: Record<string, any>) => {
    // Validate current step
    const isValid = validateStep ? validateStep(currentStep, data) : true;

    if (isValid) {
      setCompletedSteps(prev => new Set(prev).add(currentStep));

      if (currentStep < steps.length - 1) {
        onStepChange(currentStep + 1);
      } else {
        // Final step, call the original onSubmit
        formProps.onSubmit(data);
      }
    }
  };

  return (
    <div className="wizard-form">
      {showStepIndicator && (
        <div className="wizard-steps">
          {steps.map((step, index) => (
            <div
              key={index}
              className={`wizard-step ${
                index === currentStep ? 'active' :
                completedSteps.has(index) ? 'completed' :
                'pending'
              } ${canGoToStep(index) ? 'clickable' : ''}`}
              onClick={() => handleStepChange(index)}
            >
              <div className="step-number">{index + 1}</div>
              <div className="step-title">{step.title}</div>
            </div>
          ))}
        </div>
      )}

      <div className="wizard-content">
        <AdvancedForm
          {...formProps}
          sections={[steps[currentStep]]}
          onSubmit={handleStepSubmit}
          submitButtonText={currentStep === steps.length - 1 ? 'Finish' : 'Next'}
        />

        {allowBackNavigation && currentStep > 0 && (
          <button
            type="button"
            className="wizard-back-button"
            onClick={() => handleStepChange(currentStep - 1)}
          >
            Back
          </button>
        )}
      </div>
    </div>
  );
};

export interface DynamicFormProps extends Omit<AdvancedFormProps, 'sections'> {
  fields: FormField[];
  fieldGroups?: {
    name: string;
    label: string;
    fields: string[]; // field names
    repeatable?: boolean;
    minItems?: number;
    maxItems?: number;
  }[];
}

export const DynamicForm: React.FC<DynamicFormProps> = ({
  fields,
  fieldGroups = [],
  initialData = {},
  onSubmit,
  ...formProps
}) => {
  const [groupInstances, setGroupInstances] = useState<Map<string, number>>(
    new Map(fieldGroups.map(group => [group.name, group.minItems || 1]))
  );

  const addGroupInstance = (groupName: string) => {
    setGroupInstances(prev => {
      const current = prev.get(groupName) || 1;
      const group = fieldGroups.find(g => g.name === groupName);
      const maxItems = group?.maxItems;

      if (maxItems && current >= maxItems) return prev;

      return new Map(prev.set(groupName, current + 1));
    });
  };

  const removeGroupInstance = (groupName: string, instanceIndex: number) => {
    setGroupInstances(prev => {
      const current = prev.get(groupName) || 1;
      const group = fieldGroups.find(g => g.name === groupName);
      const minItems = group?.minItems || 1;

      if (current <= minItems) return prev;

      return new Map(prev.set(groupName, current - 1));
    });
  };

  const generateSections = (): FormSection[] => {
    const sections: FormSection[] = [];
    const processedFields = new Set<string>();

    // Handle field groups
    fieldGroups.forEach(group => {
      const groupFields: FormField[] = [];
      const instanceCount = groupInstances.get(group.name) || 1;

      for (let i = 0; i < instanceCount; i++) {
        group.fields.forEach(fieldName => {
          const baseField = fields.find(f => f.name === fieldName);
          if (baseField) {
            const instanceField: FormField = {
              ...baseField,
              name: `${baseField.name}_${i}`,
              label: `${baseField.label} ${i + 1}`
            };
            groupFields.push(instanceField);
            processedFields.add(fieldName);
          }
        });
      }

      sections.push({
        title: group.label,
        fields: groupFields,
        description: group.repeatable ? `Add multiple ${group.label.toLowerCase()}` : undefined
      });

      // Add controls for repeatable groups
      if (group.repeatable) {
        const currentCount = groupInstances.get(group.name) || 1;
        const canAdd = !group.maxItems || currentCount < group.maxItems;
        const canRemove = currentCount > (group.minItems || 1);

        sections.push({
          fields: [
            {
              name: `${group.name}_controls`,
              label: '',
              type: 'text',
              render: () => (
                <div className="group-controls">
                  {canAdd && (
                    <button
                      type="button"
                      onClick={() => addGroupInstance(group.name)}
                      className="add-group-button"
                    >
                      + Add {group.label}
                    </button>
                  )}
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => removeGroupInstance(group.name, currentCount - 1)}
                      className="remove-group-button"
                    >
                      - Remove {group.label}
                    </button>
                  )}
                </div>
              )
            } as any
          ]
        });
      }
    });

    // Handle remaining fields not in groups
    const remainingFields = fields.filter(field => !processedFields.has(field.name));
    if (remainingFields.length > 0) {
      sections.unshift({
        fields: remainingFields
      });
    }

    return sections;
  };

  return (
    <AdvancedForm
      {...formProps}
      sections={generateSections()}
      initialData={initialData}
      onSubmit={onSubmit}
    />
  );
};
