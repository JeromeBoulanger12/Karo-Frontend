// The server explains a refused action in English (`message` or `error` in the response). The messages a user can
// meet are translated here; any other one (an internal or technical message) gives way to the caller's fallback,
// so the app never shows English text in French. Keys are the server's exact text; values are serverErrors.* keys.
const KEYS: Record<string, string> = {
  // Envelopes
  'Bill envelopes require a target amount.': 'billNeedsAmount',
  'Bill envelopes require a schedule type.': 'billNeedsSchedule',
  'A bill envelope must specify a payment schedule.': 'billNeedsSchedule',
  'Monthly bills require a valid day of month (1-31).': 'billNeedsDay',
  'Day of month must be between 1 and 31.': 'billNeedsDay',
  'Annual scheduled bills require at least one payment date.': 'billNeedsDates',
  'At least one payment date required.': 'billNeedsDates',
  'Bi-weekly bills require a first payment date.': 'billNeedsFirstDate',
  'An automatic withdrawal envelope must specify a withdrawal frequency.': 'withdrawalNeedsFrequency',
  'Debt envelopes require the debt account they pay down.': 'debtNeedsCard',
  'A debt-payment envelope must specify which debt account it pays down.': 'debtNeedsCard',
  'A debt envelope cannot be funded from the debt account it pays.': 'debtSameAccount',
  'A debt envelope is paid by hand and cannot have an automatic withdrawal.': 'debtNoWithdrawal',
  'Shared percentage must be between 0 and 100.': 'sharedPercentage',
  'Cannot link an envelope to itself.': 'linkItself',
  'Cannot transfer an envelope to itself.': 'transferItself',
  'Insufficient balance in the envelope.': 'insufficientEnvelope',
  'Insufficient balance in the source envelope.': 'insufficientEnvelope',
  'Payment amount exceeds the envelope balance.': 'insufficientEnvelope',
  'Payment amount exceeds the bill balance.': 'paymentOverBill',
  'This bill has no balance to pay.': 'billNothingToPay',
  'Payment amount exceeds the amount owed on this debt.': 'paymentOverDebt',
  'Money cannot be withdrawn from a debt envelope.': 'debtNoWithdraw',
  'Payment amount must be positive.': 'amountPositive',
  'Withdrawal amount must be positive.': 'amountPositive',
  'Transfer amount must be positive.': 'amountPositive',
  'The transfer amount must be greater than 0.': 'amountPositive',
  'Amount must be greater than 0': 'amountPositive',
  'The received amount cannot be negative.': 'amountPositive',
  'Only bill envelopes can be paid automatically.': 'billOnly',
  'Only bill envelopes can be marked as paid.': 'billOnly',
  'The colour must be a hex value such as #1F7A4D.': 'colour',
  // Paycheck rules
  'A bill share, goal share or automatic withdrawal can only be the single rule of its envelope.': 'exclusiveRule',
  'A goal share needs the goal\'s target amount and target date.': 'goalNeedsTarget',
  'A goal share needs a regular pay frequency.': 'goalNeedsRegularPay',
  'A fixed-amount rule requires a fixed amount.': 'ruleNeedsAmount',
  'A percentage rule requires a percentage value.': 'ruleNeedsPercentage',
  'Only bill envelopes can use BillProrated allocation type.': 'billShareOnly',
  'Only savings goal envelopes can use GoalProrated allocation type.': 'goalShareOnly',
  'Cannot calculate bill allocation: no paychecks within billing cycle.': 'noPaycheckInCycle',
  'Fixed pay must be greater than zero.': 'fixedPayPositive',
  'Automatic paychecks need a regular frequency.': 'autoPayNeedsRegular',
  'Unknown deposit account': 'unknownDepositAccount',
  // Accounts and transfers
  'No accounts available': 'noAccount',
  'Debt accounts require their debt terms.': 'debtTerms',
  'Only balances entered by hand can be changed or deleted.': 'manualBalanceOnly',
  'A balance note cannot exceed 500 characters.': 'balanceNote',
  'The source account has no surplus to transfer.': 'noSurplus',
  'The transfer amount is larger than the source account\'s balance.': 'transferOverBalance',
  'Transfers are only possible between chequing, savings and investment accounts.': 'transferAccountTypes',
  'The source and destination accounts must be different.': 'transferSameAccount',
  'Cannot transfer between the same account.': 'transferSameAccount',
  // Plans
  'Your plan does not allow more envelopes': 'planEnvelopes',
  'Your plan does not allow more accounts': 'planAccounts',
  'Your plan does not allow more jobs': 'planJobs',
  'A paid plan is required': 'paidPlan',
  'Automatic paychecks are available on paid plans only.': 'paidPlan',
  'Balance history is not included in your plan': 'paidPlan',
  'Sharing envelopes with members requires the Couple plan': 'householdPlan',
  'Adding members requires the Couple plan': 'householdPlan',
  'Sharing an account with members requires the Couple plan': 'householdPlan',
  // Until the server sends the Couple messages (Karo, plan key renamed)
  'Sharing envelopes with members requires the Family plan': 'householdPlan',
  'Adding members requires the Family plan': 'householdPlan',
  'Sharing an account with members requires the Family plan': 'householdPlan',
  // Joint accounts
  'Only the account\'s owner can delete it': 'ownerOnlyDelete',
  'Only the account\'s owner can share it': 'ownerOnlyShare',
  'Only other members of the household can share the account': 'shareMembersOnly',
  'The owner already has the account.': 'shareMembersOnly',
  // Bill sharing on a joint account
  'The shares of a bill add up to more than 100 %.': 'billPartsOver',
  'Only a joint account can share its bills.': 'jointOnly',
  'The parts must add up to 100 %.': 'splitHundred',
  'Only the people who share the account can take part of its bills.': 'splitPeople',
  'Each part must be between 0 and 100 %.': 'splitRange',
  'Each person who pays a part needs a job paid into the account.': 'splitNeedsPaycheck',
  'You already have a paid subscription. Change it from Manage my subscription.': 'alreadySubscribed',
  'This is already your plan.': 'alreadyYourPlan',
  'You have no paid subscription to manage.': 'noSubscription',
  'The payment page could not be opened. Try again later.': 'tryLater',
  'The plan could not be changed. Try again later.': 'tryLater',
  'The subscription could not be changed. Try again later.': 'tryLater',
  'The subscription page could not be opened. Try again later.': 'tryLater',
  // Household
  'This household already has the maximum number of members': 'householdFull',
  'This household\'s plan no longer includes members': 'householdPlanEnded',
  'This invitation was already accepted': 'invitationAccepted',
  'This invitation was already accepted.': 'invitationAccepted',
  'This invitation was sent to another address': 'invitationOtherAddress',
  'User is already a member of this household': 'alreadyMember',
  'Cannot remove yourself from household': 'removeYourself',
  'Cannot remove the only owner from household': 'removeOwner'
}

type Translate = (key: string) => string

// The server's text of a failed request, if any
export const serverText = (err: unknown): string => {
  const data = (err as { response?: { data?: { message?: unknown; error?: unknown } } })?.response?.data
  const text = typeof data?.message === 'string' ? data.message : typeof data?.error === 'string' ? data.error : ''
  return text.trim()
}

// The translated reason a request was refused, or the fallback when the server's text is not one a user should see
export const serverErrorMessage = (err: unknown, t: Translate, fallback: string): string => {
  const key = KEYS[serverText(err)]
  return key ? t(`serverErrors.${key}`) : fallback
}
