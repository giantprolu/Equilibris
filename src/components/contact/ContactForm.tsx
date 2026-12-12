import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Send, Check } from 'lucide-react';

const ContactForm = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
    consent: false,
    website: '', // pot de miel anti-spam, laissé vide par les humains
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  
  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.name.trim()) {
      newErrors.name = 'Le nom est requis';
    }
    
    if (!formData.email.trim()) {
      newErrors.email = 'L\'email est requis';
    } else if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
      newErrors.email = 'L\'email est invalide';
    }
    
    if (!formData.message.trim()) {
      newErrors.message = 'Le message est requis';
    }
    
    if (!formData.consent) {
      newErrors.consent = 'Votre accord est nécessaire pour traiter votre demande';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const isCheckbox = e.target instanceof HTMLInputElement && e.target.type === 'checkbox';
    setFormData((prev) => ({
      ...prev,
      [name]: isCheckbox ? (e.target as HTMLInputElement).checked : value,
    }));
    setSubmitError('');
    
    // Clear error when typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: '',
      }));
    }
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      
      if (res.ok) {
        setIsSubmitted(true);
        setFormData({ name: '', email: '', phone: '', subject: '', message: '', consent: false, website: '' });
        return;
      }
      
      const data = await res.json().catch(() => ({}));
      if (res.status === 422 && data.errors) {
        setErrors(data.errors);
      } else {
        setSubmitError(data.error || "Une erreur est survenue. Merci de réessayer ou de nous écrire à contact@equilibris-consulting.com.");
      }
    } catch {
      setSubmitError("Impossible d'envoyer le message. Vérifiez votre connexion ou écrivez-nous à contact@equilibris-consulting.com.");
    } finally {
      setIsSubmitting(false);
    }
  };
  
  return (
    <div className="bg-white rounded-lg shadow-md p-8">
      {isSubmitted ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-8"
        >
          <div className="inline-flex items-center justify-center bg-primary-100 text-primary-600 rounded-full w-16 h-16 mb-6">
            <Check className="w-8 h-8" />
          </div>
          <h3 className="text-2xl font-bold mb-4">Message envoyé !</h3>
          <p className="text-secondary-700">
            Merci pour votre message. Nous vous répondrons dans les plus brefs délais.
          </p>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {/* Pot de miel : invisible pour les visiteurs, rempli par les robots */}
          <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
            <label htmlFor="website">Ne pas remplir ce champ</label>
            <input
              type="text"
              id="website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={formData.website}
              onChange={handleChange}
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-secondary-700 mb-2">
                Nom complet <span className="text-accent-500">*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-colors ${
                  errors.name ? 'border-accent-500' : 'border-secondary-200'
                }`}
              />
              {errors.name && (
                <p className="mt-1 text-sm text-accent-500">{errors.name}</p>
              )}
            </div>
            
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-secondary-700 mb-2">
                Email <span className="text-accent-500">*</span>
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-colors ${
                  errors.email ? 'border-accent-500' : 'border-secondary-200'
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-sm text-accent-500">{errors.email}</p>
              )}
            </div>
            
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-secondary-700 mb-2">
                Téléphone
              </label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-colors ${
                  errors.phone ? 'border-accent-500' : 'border-secondary-200'
                }`}
              />
              {errors.phone && (
                <p className="mt-1 text-sm text-accent-500">{errors.phone}</p>
              )}
            </div>
            
            <div>
              <label htmlFor="subject" className="block text-sm font-medium text-secondary-700 mb-2">
                Sujet
              </label>
              <select
                id="subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-secondary-200 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-colors"
              >
                <option value="">Sélectionnez un sujet</option>
                <option value="coaching">Coaching individuel</option>
                <option value="team">Accompagnement d'équipe</option>
                <option value="legal">Conseil en droit social</option>
                <option value="training">Formation</option>
                <option value="other">Autre</option>
              </select>
            </div>
          </div>
          
          <div className="mb-6">
            <label htmlFor="message" className="block text-sm font-medium text-secondary-700 mb-2">
              Message <span className="text-accent-500">*</span>
            </label>
            <textarea
              id="message"
              name="message"
              rows={5}
              value={formData.message}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-colors ${
                errors.message ? 'border-accent-500' : 'border-secondary-200'
              }`}
            ></textarea>
            {errors.message && (
              <p className="mt-1 text-sm text-accent-500">{errors.message}</p>
            )}
          </div>
          
          <div className="mb-6">
            <div className="flex items-start">
              <input
                type="checkbox"
                id="consent"
                name="consent"
                checked={formData.consent}
                onChange={handleChange}
                aria-invalid={!!errors.consent}
                aria-describedby={errors.consent ? 'consent-error' : undefined}
                className="mt-1 mr-3 h-4 w-4 shrink-0 rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
              />
              <label htmlFor="consent" className="text-sm text-secondary-700">
                J'accepte que les informations saisies soient utilisées par Equilibris Consulting
                pour répondre à ma demande. Elles sont conservées 3 ans au maximum et ne sont
                jamais transmises à des tiers. Vous pouvez demander leur consultation, rectification
                ou suppression à tout moment.{' '}
                <Link to="/politique-confidentialite" className="text-primary-600 underline hover:text-primary-700">
                  Politique de confidentialité
                </Link>
                <span className="text-accent-500"> *</span>
              </label>
            </div>
            {errors.consent && (
              <p id="consent-error" className="mt-1 text-sm text-accent-500">{errors.consent}</p>
            )}
          </div>
          
          {submitError && (
            <p role="alert" className="mb-6 rounded-md bg-accent-50 px-4 py-3 text-sm text-accent-700">
              {submitError}
            </p>
          )}
          
          <div className="text-right">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`btn-primary inline-flex items-center ${
                isSubmitting ? 'opacity-75 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Envoi en cours...
                </>
              ) : (
                <>
                  Envoyer le message
                  <Send className="ml-2 h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ContactForm;