export function readFixedDecimal(value: unknown, places: number, label: string): bigint {
  if (!Number.isInteger(places) || places < 0 || places > 4)
    throw new Error('Invalid decimal precision.');
  if (typeof value !== 'string' || value.length > 32)
    throw new Error(`${label} must be a plain decimal number.`);
  const clean = value.trim();
  const pattern = new RegExp(`^[+-]?\\d{1,12}${places ? `(?:\\.\\d{1,${places}})?` : ''}$`);
  if (!pattern.test(clean))
    throw new Error(`${label} must be a plain number with at most ${places} decimal places.`);
  const negative = clean.startsWith('-');
  const [whole, fraction = ''] = clean.replace(/^[+-]/, '').split('.');
  const result =
    BigInt(whole!) * 10n ** BigInt(places) + BigInt(fraction.padEnd(places, '0') || '0');
  return negative ? -result : result;
}

export function formatFixedDecimal(value: bigint, places: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(places + 1, '0');
  return `${negative ? '-' : ''}${places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits}`;
}

export function roundedDivision(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error('A divisor must be positive.');
  const magnitude = numerator < 0n ? -numerator : numerator;
  const quotient = (magnitude * 2n + denominator) / (denominator * 2n);
  return numerator < 0n ? -quotient : quotient;
}

const businessCalculators = new Set([
  'profit-margin',
  'break-even-calculator',
  'revenue-calculator',
  'conversion-rate',
  'cpm-calculator',
  'markup-calculator',
  'commission-calculator',
  'salary-calculator',
  'roi-calculator',
  'roas-calculator',
  'ctr-calculator',
  'cpc-calculator',
  'freelance-rate-calculator',
  'vat-calculator',
  'mortgage-calculator',
  'tax-split',
]);
export function runBusinessCalculator(
  id: string,
  values: Record<string, string>,
): string | undefined {
  if (!businessCalculators.has(id)) return undefined;
  const number = (key: string, label: string, places = 2) => {
    const value = readFixedDecimal(values[key], places, label);
    if (value < 0n) throw new Error(`${label} cannot be negative.`);
    return value;
  };
  const money = (value: bigint) => formatFixedDecimal(value, 2);
  const percentage = (part: bigint, whole: bigint) =>
    `${formatFixedDecimal(roundedDivision(part * 10000n, whole), 2)}%`;
  const ratio = (part: bigint, whole: bigint) =>
    formatFixedDecimal(roundedDivision(part * 10000n, whole), 4);
  if (id === 'tax-split') {
    const amount = number('amount', 'Amount');
    const rate = number('rate', 'Tax rate', 4);
    const share = number('share', 'Component A share', 4);
    if (rate > 1000000n || share > 1000000n)
      throw new Error('Tax rate and component share must be between 0% and 100%.');
    if (!['included', 'added'].includes(values.mode ?? ''))
      throw new Error('Choose tax included or added.');
    const label = (key: string, fallback: string) => {
      const raw = values[key] ?? fallback;
      if (
        typeof raw !== 'string' ||
        raw.length > 40 ||
        [...raw].some(
          (c) =>
            c === ':' || c.charCodeAt(0) < 32 || (c.charCodeAt(0) >= 127 && c.charCodeAt(0) <= 159),
        )
      )
        throw new Error(
          'Component names accept up to 40 plain-text characters without colons or controls.',
        );
      return raw.trim() || fallback;
    };
    const a = label('namea', 'Component A'),
      b = label('nameb', 'Component B');
    if (a.toLowerCase() === b.toLowerCase())
      throw new Error('Give each tax component a distinct name.');
    const net =
      values.mode === 'included' ? roundedDivision(amount * 1000000n, 1000000n + rate) : amount;
    const tax = values.mode === 'included' ? amount - net : roundedDivision(net * rate, 1000000n);
    const first = roundedDivision(tax * share, 1000000n);
    const percent = (n: bigint) => formatFixedDecimal(n, 4).replace(/\.?0+$/, '');
    return `Net amount: ${money(net)}\nTax total: ${money(tax)}\n${a} (${percent(share)}%): ${money(first)}\n${b} (${percent(1000000n - share)}%): ${money(tax - first)}\nTotal amount: ${money(net + tax)}`;
  }
  if (id === 'markup-calculator') {
    const cost = number('cost', 'Cost');
    const markup = number('markup', 'Markup');
    const profit = roundedDivision(cost * markup, 10000n);
    const price = cost + profit;
    return `Selling price: ${money(price)}\nProfit: ${money(profit)}\nMargin: ${price ? percentage(profit, price) : 'not defined (zero selling price)'}`;
  }
  if (id === 'commission-calculator') {
    const sale = number('sale', 'Sale amount');
    const rate = number('rate', 'Commission rate');
    const base = readFixedDecimal(values.base?.trim() || '0', 2, 'Base pay');
    if (base < 0n || rate > 10000n)
      throw new Error('Base pay must be nonnegative; commission rate must be between 0% and 100%.');
    const commission = roundedDivision(sale * rate, 10000n);
    return `Commission: ${money(commission)}\nBase pay: ${money(base)}\nTotal pay: ${money(base + commission)}`;
  }
  if (id === 'salary-calculator') {
    const amount = number('amount', 'Amount');
    const hours = number('hours', 'Hours per week');
    const weeks = number('weeks', 'Paid weeks per year');
    if (!hours || hours > 16800n || !weeks || weeks > 5200n)
      throw new Error('Use hours from 0.01 to 168 and paid weeks from 0.01 to 52.');
    if (!['hourly', 'annual'].includes(values.mode ?? ''))
      throw new Error('Choose hourly rate or annual salary.');
    const annual =
      values.mode === 'hourly' ? roundedDivision(amount * hours * weeks, 10000n) : amount;
    return `Annual salary: ${money(annual)}\nMonthly salary: ${money(roundedDivision(annual, 12n))}\nWeekly pay (paid weeks): ${money(roundedDivision(annual * 100n, weeks))}\nDaily pay (5-day week): ${money(roundedDivision(annual * 100n, weeks * 5n))}\nHourly rate: ${money(roundedDivision(annual * 10000n, hours * weeks))}`;
  }
  if (id === 'roi-calculator') {
    const invested = number('invested', 'Amount invested');
    const returned = number('returned', 'Amount returned');
    if (!invested) throw new Error('Amount invested must be greater than zero.');
    let result = `Return on investment: ${percentage(returned - invested, invested)}\nNet profit: ${money(returned - invested)}`;
    if (values.years?.trim()) {
      const years = number('years', 'Holding period');
      if (!years || years > 10000n)
        throw new Error('Holding period must be from 0.01 to 100 years.');
      const annualized =
        Math.expm1(Math.log(Number(returned) / Number(invested)) / (Number(years) / 100)) * 100;
      if (!Number.isFinite(annualized) && returned !== 0n)
        throw new Error('The annualized return exceeds the supported number range.');
      result += `\nAnnualized return: ${returned === 0n ? '-100.00' : annualized.toFixed(2)}%`;
    }
    return result;
  }
  if (id === 'roas-calculator') {
    const spend = number('spend', 'Ad spend');
    const revenue = number('revenue', 'Revenue from ads');
    if (!spend) throw new Error('Ad spend must be greater than zero.');
    return `Return on ad spend: ${ratio(revenue, spend)}×\nRevenue as a percentage of spend: ${percentage(revenue, spend)}\nRevenue minus ad spend: ${money(revenue - spend)}`;
  }
  if (id === 'ctr-calculator' || id === 'cpc-calculator') {
    const clicks = number('clicks', 'Clicks', 0);
    if (id === 'ctr-calculator') {
      const impressions = number('impressions', 'Impressions', 0);
      if (!impressions) throw new Error('Impressions must be greater than zero.');
      return `Click-through rate: ${percentage(clicks, impressions)}`;
    }
    if (!clicks) throw new Error('Clicks must be greater than zero.');
    return `Cost per click: ${formatFixedDecimal(roundedDivision(number('spend', 'Campaign cost') * 100n, clicks), 4)}`;
  }
  if (id === 'freelance-rate-calculator') {
    const income = number('income', 'Desired yearly take-home');
    const costs = number('costs', 'Yearly business costs');
    const tax = number('tax', 'Tax rate');
    const hours = number('hours', 'Billable hours per week');
    const off = number('off', 'Weeks off per year');
    if (tax >= 10000n || !hours || hours > 16800n || off >= 5200n)
      throw new Error(
        'Tax must be below 100%; billable hours must be from 0.01 to 168; weeks off must be below 52.',
      );
    const revenue = roundedDivision(income * 10000n, 10000n - tax) + costs;
    const billable = hours * (5200n - off);
    const rate = roundedDivision(revenue * 10000n, billable);
    return `Hourly rate: ${money(rate)}\nDay rate (8 hours): ${money(roundedDivision(revenue * 80000n, billable))}\nRevenue needed per year: ${money(revenue)}\nPer month: ${money(roundedDivision(revenue, 12n))}\nBillable hours per year: ${formatFixedDecimal(billable, 4)}`;
  }
  if (id === 'vat-calculator') {
    const amount = number('amount', 'Amount');
    const rate = number('rate', 'Tax rate');
    if (rate > 10000n) throw new Error('Tax rate must be between 0% and 100%.');
    if (!['net', 'gross'].includes(values.mode ?? ''))
      throw new Error('Choose whether the amount includes tax.');
    const net = values.mode === 'gross' ? roundedDivision(amount * 10000n, 10000n + rate) : amount;
    const gross =
      values.mode === 'gross' ? amount : amount + roundedDivision(amount * rate, 10000n);
    return `Amount before tax: ${money(net)}\nTax: ${money(gross - net)}\nTotal with tax: ${money(gross)}`;
  }
  if (id === 'mortgage-calculator') {
    const principal = number('principal', 'Loan amount');
    const annualRate = number('rate', 'Annual interest rate', 4);
    const term = number('term', 'Term', 0);
    const extra = readFixedDecimal(values.extra?.trim() || '0', 2, 'Extra monthly payment');
    if (!['years', 'months'].includes(values.termUnit ?? ''))
      throw new Error('Choose years or months for the term.');
    const months = values.termUnit === 'years' ? term * 12n : term;
    if (!principal || annualRate > 1000000n || extra < 0n || months < 1n || months > 600n)
      throw new Error(
        'Use a positive loan, 0–100% annual interest, a 1–600 month term, and nonnegative extra payments.',
      );
    const rate = Number(annualRate) / 12000000;
    const payment =
      rate === 0
        ? roundedDivision(principal, months)
        : BigInt(
            Math.round(
              (Number(principal) * rate) / -Math.expm1(-Number(months) * Math.log1p(rate)),
            ),
          );
    if (!payment) throw new Error('The regular monthly payment must be at least 0.01.');
    let balance = principal;
    let interestTotal = 0n;
    const rows = ['Month,Payment,Principal,Interest,Balance'];
    for (let month = 1n; month <= months && balance > 0n; month++) {
      const interest = roundedDivision(balance * annualRate, 12000000n);
      const due = balance + interest;
      const paid = month === months || payment + extra >= due ? due : payment + extra;
      if (paid <= interest) throw new Error('The payment does not reduce the loan balance.');
      balance -= paid - interest;
      interestTotal += interest;
      rows.push(
        `${month},${money(paid)},${money(paid - interest)},${money(interest)},${money(balance)}`,
      );
    }
    return `Regular monthly payment: ${money(payment)}\nExtra monthly payment: ${money(extra)}\nPayoff in months: ${rows.length - 1}\nTotal interest: ${money(interestTotal)}\nTotal paid: ${money(principal + interestTotal)}\n\n${rows.join('\n')}`;
  }
  if (id === 'profit-margin') {
    const cost = number('cost', 'Cost');
    const price = number('price', 'Selling price');
    if (!price) throw new Error('Selling price must be greater than zero.');
    const profit = price - cost;
    return `Profit: ${money(profit)}\nMargin: ${percentage(profit, price)}\nMarkup: ${cost ? percentage(profit, cost) : 'not defined (zero cost)'}`;
  }
  if (id === 'break-even-calculator') {
    const fixed = number('fixed', 'Fixed costs');
    const price = number('price', 'Unit selling price');
    const variable = number('variable', 'Variable cost per unit');
    const contribution = price - variable;
    if (contribution <= 0n)
      throw new Error('Unit selling price must be greater than variable cost.');
    const units = (fixed + contribution - 1n) / contribution;
    return `Contribution per unit: ${money(contribution)}\nWhole units: ${units}\nRevenue at ${units} units: ${money(units * price)}`;
  }
  if (id === 'revenue-calculator') {
    const price = number('price', 'Unit price');
    const units = number('units', 'Units sold', 3);
    const months = number('months', 'Projection months', 0);
    const growth = readFixedDecimal(values.growth, 2, 'Monthly growth');
    if (months < 1n || months > 120n)
      throw new Error('Choose between 1 and 120 projection months.');
    if (growth < -10000n || growth > 100000n)
      throw new Error('Monthly growth must be between -100% and 1000%.');
    const discount = readFixedDecimal(values.discount ?? '0', 2, 'Average discount');
    if (discount < 0n || discount > 10000n)
      throw new Error('Average discount must be between 0% and 100%.');
    let numerator = price * units * (10000n - discount);
    let denominator = 10000000n;
    const current = roundedDivision(numerator, denominator);
    if (current > 10n ** 18n) throw new Error('The forecast exceeds the supported amount range.');
    let sum = numerator;
    // Round only displayed amounts, not each month's growth or the running total.
    for (let month = 1n; month < months; month++) {
      numerator *= 10000n + growth;
      denominator *= 10000n;
      sum = sum * 10000n + numerator;
      if (sum > 10n ** 18n * denominator)
        throw new Error('The forecast exceeds the supported amount range.');
    }
    return `Current revenue: ${money(current)}\nProjected total (${months} ${months === 1n ? 'month' : 'months'}): ${money(roundedDivision(sum, denominator))}\nFinal month revenue: ${money(roundedDivision(numerator, denominator))}`;
  }
  if (id === 'conversion-rate') {
    const visitors = number('visitors', 'Visitors', 0);
    const conversions = number('conversions', 'Conversions', 0);
    if (!visitors) throw new Error('Visitors must be greater than zero.');
    return `Conversion rate: ${percentage(conversions, visitors)}\nVisitors per conversion: ${conversions ? ratio(visitors, conversions) : 'not defined (zero conversions)'}`;
  }
  const spend = number('spend', 'Advertising spend');
  const impressions = number('impressions', 'Impressions', 0);
  if (!impressions) throw new Error('Impressions must be greater than zero.');
  return `Cost per 1,000 impressions: ${formatFixedDecimal(roundedDivision(spend * 100000n, impressions), 4)}`;
}
