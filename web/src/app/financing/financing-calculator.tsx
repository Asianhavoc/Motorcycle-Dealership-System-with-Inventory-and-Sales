"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, CircleHelp } from "lucide-react";
import { peso } from "@/lib/motorcycles";

type FinancingCalculatorProps = {
  initialPrice: number;
  selectedName?: string;
};

export default function FinancingCalculator({ initialPrice, selectedName }: FinancingCalculatorProps) {
  const [price, setPrice] = useState(initialPrice);
  const [downPaymentPercent, setDownPaymentPercent] = useState(20);
  const [annualRate, setAnnualRate] = useState(12);
  const [termMonths, setTermMonths] = useState(36);
  const downPayment = Math.round((price * downPaymentPercent) / 100);
  const principal = Math.max(price - downPayment, 0);
  const monthlyRate = annualRate / 100 / 12;
  const monthlyPayment = monthlyRate === 0
    ? principal / termMonths
    : (principal * monthlyRate) / (1 - (1 + monthlyRate) ** -termMonths);
  const totalPayments = monthlyPayment * termMonths;

  return (
    <section className="calculator-layout" aria-label="Sample financing calculator">
      <div className="calculator-controls">
        <div className="calculator-heading"><Calculator aria-hidden="true" size={19} /><div><span>ESTIMATE BUILDER</span><strong>{selectedName ?? "Choose your assumptions"}</strong></div></div>
        <label className="form-field">
          <span>Motorcycle price <small>PHP</small></span>
          <input type="number" min="1" step="1000" value={price} onChange={(event) => setPrice(Math.max(1, Number(event.target.value) || 1))} />
        </label>
        <label className="form-field range-field">
          <span>Down payment <strong>{downPaymentPercent}%</strong></span>
          <input type="range" min="10" max="60" step="5" value={downPaymentPercent} onChange={(event) => setDownPaymentPercent(Number(event.target.value))} />
          <small>{peso.format(downPayment)}</small>
        </label>
        <label className="form-field">
          <span>Example annual rate <small>%</small></span>
          <input type="number" min="0" max="60" step="0.25" value={annualRate} onChange={(event) => setAnnualRate(Math.max(0, Number(event.target.value) || 0))} />
        </label>
        <label className="form-field">
          <span>Repayment term</span>
          <select value={termMonths} onChange={(event) => setTermMonths(Number(event.target.value))}>
            <option value={12}>12 months</option>
            <option value={24}>24 months</option>
            <option value={36}>36 months</option>
            <option value={48}>48 months</option>
            <option value={60}>60 months</option>
          </select>
        </label>
        <p className="assumption-label"><CircleHelp aria-hidden="true" size={14} /> Example inputs only. Replace with provider-approved terms.</p>
      </div>
      <div className="payment-result">
        <p className="eyebrow">YOUR SAMPLE ESTIMATE</p>
        <span className="monthly-label">ESTIMATED MONTHLY PAYMENT</span>
        <strong className="monthly-amount">{peso.format(Math.round(monthlyPayment))}</strong>
        <span className="monthly-term">for {termMonths} months · sample fixed-rate calculation</span>
        <div className="payment-breakdown">
          <div><span>Vehicle price</span><strong>{peso.format(price)}</strong></div>
          <div><span>Example down payment</span><strong>{peso.format(downPayment)}</strong></div>
          <div><span>Estimated amount financed</span><strong>{peso.format(principal)}</strong></div>
          <div><span>Total of sample payments</span><strong>{peso.format(Math.round(totalPayments))}</strong></div>
        </div>
        <Link className="button button-light" href="/inquiry?type=financing">Ask about financing <ArrowRight aria-hidden="true" size={16} /></Link>
      </div>
    </section>
  );
}