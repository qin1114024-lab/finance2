import {
  BankAccount,
  Budget,
  FinancialGoal,
  ForeignCurrencyAsset,
  InstallmentPlan,
  MarketSettings,
  StockTrade,
  Transaction,
} from './types';
import {
  calculateNetWorth,
  calculateStockHoldings,
  formatMoney,
} from './utils/finance';

export interface AnalysisInput {
  transactions: Transaction[];
  accounts: BankAccount[];
  budgets: Budget[];
  goals: FinancialGoal[];
  stockTrades: StockTrade[];
  fxAssets: ForeignCurrencyAsset[];
  installments: InstallmentPlan[];
  marketSettings: MarketSettings;
  selectedMonth: string;
}

/**
 * 內建規則式智慧財務診斷引擎（免付費 API、免暴露金鑰、離線可用）
 *
 * 安全性考量：
 * 不於前端打包 Gemini API Key，避免部署於 GitHub Pages 時金鑰外洩。
 * 若日後需串接 LLM，應透過 Firebase Cloud Functions 或後端伺服器代理呼叫。
 */
export const getFinancialAdvice = async ({
  transactions,
  accounts,
  budgets,
  goals,
  stockTrades,
  fxAssets,
  installments,
  marketSettings,
  selectedMonth,
}: AnalysisInput): Promise<string> => {
  const monthTransactions = transactions.filter((t) => t.date.startsWith(selectedMonth));

  const totalIncome = monthTransactions
    .filter((t) => t.type === 'INCOME')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = monthTransactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce((sum, t) => sum + t.amount, 0);

  const netCashflow = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (netCashflow / totalIncome) * 100 : 0;

  const netWorth = calculateNetWorth(
    accounts,
    stockTrades,
    fxAssets,
    installments,
    goals,
    marketSettings
  );
  const holdings = calculateStockHoldings(stockTrades, marketSettings);

  // 支出分類排序
  const categorySpending = monthTransactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce<Record<string, number>>((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {});

  const sortedCategories = Object.entries(categorySpending).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedCategories[0];

  // 預算執行
  const monthBudgets = budgets.filter((b) => !b.period || b.period === selectedMonth);
  const overBudgets = monthBudgets
    .map((b) => ({
      ...b,
      spent: categorySpending[b.category] || 0,
    }))
    .filter((b) => b.spent > b.limit);

  const warningBudgets = monthBudgets
    .map((b) => ({
      ...b,
      spent: categorySpending[b.category] || 0,
    }))
    .filter((b) => b.spent <= b.limit && b.limit > 0 && b.spent / b.limit >= 0.8);

  // 資產配置比例
  const stockShare =
    netWorth.totalAssetsTwd > 0 ? (netWorth.stockValueTwd / netWorth.totalAssetsTwd) * 100 : 0;
  const fxShare =
    netWorth.totalAssetsTwd > 0 ? (netWorth.fxTotalTwd / netWorth.totalAssetsTwd) * 100 : 0;
  const cashShare =
    netWorth.totalAssetsTwd > 0 ? (netWorth.bankTotalTwd / netWorth.totalAssetsTwd) * 100 : 0;
  const debtRatio =
    netWorth.totalAssetsTwd > 0 ? (netWorth.totalLiabilitiesTwd / netWorth.totalAssetsTwd) * 100 : 0;

  // 健康評級
  let healthLabel = '穩健';
  if (totalIncome > 0 && savingsRate >= 40 && debtRatio < 20 && overBudgets.length === 0) {
    healthLabel = '非常健康';
  } else if (netCashflow < 0 || debtRatio > 50) {
    healthLabel = '需立即關注';
  } else if (overBudgets.length > 0 || debtRatio > 30) {
    healthLabel = '良好但有優化空間';
  }

  const strengths: string[] = [];
  if (totalIncome > 0 && savingsRate >= 20) {
    strengths.push(
      `• ${selectedMonth} 儲蓄率達 ${savingsRate.toFixed(1)}%（結餘 ${formatMoney(netCashflow)}），高於常見 20% 建議門檻。`
    );
  }
  if (netWorth.stockUnrealizedPnlTwd >= 0 && holdings.length > 0) {
    strengths.push(
      `• 股票部位目前帳面獲利 ${formatMoney(netWorth.stockUnrealizedPnlTwd)}（依手動設定參考價估算，非即時行情）。`
    );
  }
  if (fxShare >= 5 && netWorth.fxTotalTwd > 0) {
    strengths.push(
      `• 已配置 ${fxShare.toFixed(1)}% 外幣資產（${formatMoney(netWorth.fxTotalTwd)}），具備幣別分散效果。`
    );
  }
  if (debtRatio < 15) {
    strengths.push(`• 負債資產比僅 ${debtRatio.toFixed(1)}%，財務槓桿控制得宜。`);
  }
  if (strengths.length === 0) {
    strengths.push('• 已建立完整的記帳與資產負債追蹤架構，持續累積紀錄將能提升分析精準度。');
  }

  const risks: string[] = [];
  if (overBudgets.length > 0) {
    overBudgets.forEach((b) => {
      risks.push(
        `• 「${b.category}」預算超支：已支出 ${formatMoney(b.spent)}，超過預算上限 ${formatMoney(b.limit)}（超出 ${formatMoney(b.spent - b.limit)}）。`
      );
    });
  }
  if (warningBudgets.length > 0) {
    warningBudgets.forEach((b) => {
      const pct = ((b.spent / b.limit) * 100).toFixed(0);
      risks.push(`• 「${b.category}」已使用 ${pct}% 預算，接近上限，請留意後續消費。`);
    });
  }
  if (netCashflow < 0) {
    risks.push(`• ${selectedMonth} 現金流為負（透支 ${formatMoney(Math.abs(netCashflow))}），建議檢視非必要支出。`);
  }
  if (netWorth.stockUnrealizedPnlTwd < 0 && holdings.length > 0) {
    risks.push(
      `• 股票部位目前帳面未實現虧損 ${formatMoney(Math.abs(netWorth.stockUnrealizedPnlTwd))}，建議留意單一標的集中度與風險承受度。`
    );
  }
  if (stockShare > 80) {
    risks.push(`• 股票資產佔總資產達 ${stockShare.toFixed(1)}%，市場波動對淨資產影響較大，建議保留充足現金預備金。`);
  }
  if (risks.length === 0) {
    risks.push('• 本月未偵測到明顯預算超支或現金流缺口，請持續維持紀律。');
  }

  const actions: string[] = [];
  if (overBudgets.length > 0) {
    actions.push(
      `1. 下月優先調整「${overBudgets.map((b) => b.category).join('、')}」消費頻率或合理重新檢視預算配置。`
    );
  } else if (topCategory) {
    actions.push(
      `1. 本月最大支出類別為「${topCategory[0]}」（${formatMoney(topCategory[1])}），可評估是否具節流或替代方案。`
    );
  } else {
    actions.push('1. 持續記錄本月每筆收入與支出，建立完整現金流基線。');
  }

  if (cashShare < 10 && netWorth.totalAssetsTwd > 0) {
    actions.push('2. 現金流動性佔比較低，建議逐步建立相當於 3～6 個月生活費的緊急預備金。');
  } else {
    actions.push(
      `2. 目前資產結構為銀行現金 ${cashShare.toFixed(1)}% / 股票 ${stockShare.toFixed(1)}% / 外幣 ${fxShare.toFixed(1)}%，可每季依風險偏好檢視再平衡。`
    );
  }

  if (installments.length > 0 && netWorth.totalLiabilitiesTwd > 0) {
    actions.push(
      `3. 追蹤分期付款剩餘負債 ${formatMoney(netWorth.totalLiabilitiesTwd)}，避免同時累積過多零利率或高利率分期。`
    );
  } else if (goals.length > 0) {
    const activeGoal = goals[0];
    const pct =
      activeGoal.targetAmount > 0
        ? Math.min(100, (activeGoal.currentAmount / activeGoal.targetAmount) * 100).toFixed(1)
        : '0.0';
    actions.push(`3. 持續推進儲蓄目標「${activeGoal.name}」（目前進度 ${pct}%）。`);
  } else {
    actions.push('3. 建議建立至少一個明確的儲蓄目標（如緊急預備金或旅遊基金），強化儲蓄動力。');
  }

  return [
    `【${selectedMonth} 智慧財務診斷報告】（本機規則引擎產生，無須付費 API 或金鑰）`,
    '',
    `一、現況總結：財務健康度「${healthLabel}」`,
    `• 本月收入 ${formatMoney(totalIncome)}｜支出 ${formatMoney(totalExpense)}｜結餘 ${formatMoney(netCashflow)}`,
    `• 總資產 ${formatMoney(netWorth.totalAssetsTwd)}｜總負債 ${formatMoney(netWorth.totalLiabilitiesTwd)}｜淨資產 ${formatMoney(netWorth.netWorthTwd)}`,
    `  （提醒：股票與外幣市值係依手動設定之非即時參考價/匯率換算；儲蓄目標不重複計入總資產）`,
    '',
    '二、優點與亮點',
    ...strengths,
    '',
    '三、警示與風險提醒',
    ...risks,
    '',
    '四、建議行動清單',
    ...actions,
    '',
    '五、理財小語',
    '「記帳不是為了限制生活，而是讓每一筆錢都流向你真正重視的未來。」',
  ].join('\n');
};
