import { useState, useMemo } from "react";
import { useDashboard } from "@/context/DashboardContext";
import {
  Calculator,
  AlertCircle,
  Settings2,
  PieChart,
  DollarSign,
  IndianRupee,
  ArrowRightLeft,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ─── Types ──────────────────────────────────────────────────────────────────

type Currency = "USD" | "INR";

interface SttProvider {
  name: string;
  pricePerMin: number;
  currency: Currency;
}

interface TtsProviderPerChar {
  name: string;
  billing: "per-char";
  pricePer1kChars: number;
  currency: Currency;
}

interface TtsProviderPerMin {
  name: string;
  billing: "per-minute";
  pricePerMin: number;
  pulseSec: number;
  currency: Currency;
}

type TtsProvider = TtsProviderPerChar | TtsProviderPerMin;

interface TelephonyProvider {
  name: string;
  pricePerMin: number;
  currency: Currency;
  pulseSec: number;
}

// ─── Provider Data ──────────────────────────────────────────────────────────

const LLM_MODELS = {
  "gpt-4.1": { name: "GPT-4.1", inputPrice: 2.5, outputPrice: 10.0 },
  "gpt-4.1-mini": { name: "GPT-4.1-mini", inputPrice: 0.15, outputPrice: 0.60 },
  "gpt-4o": { name: "GPT-4o", inputPrice: 5.0, outputPrice: 15.0 },
  "gpt-4o-mini": { name: "GPT-4o-mini", inputPrice: 0.15, outputPrice: 0.60 },
  "claude-3.5-sonnet": { name: "Claude 3.5 Sonnet", inputPrice: 3.0, outputPrice: 15.0 },
  "claude-3-5-haiku": { name: "Claude 3.5 Haiku", inputPrice: 0.25, outputPrice: 1.25 },
  "gemini-2.5-flash": { name: "Gemini 2.5 Flash", inputPrice: 0.075, outputPrice: 0.30 },
  "gemini-2.0-flash": { name: "Gemini 2.0 Flash", inputPrice: 0.10, outputPrice: 0.40 },
};

const STT_PROVIDERS: Record<string, SttProvider> = {
  deepgram: { name: "Deepgram", pricePerMin: 0.0043, currency: "USD" },
  google: { name: "Google STT", pricePerMin: 0.006, currency: "USD" },
  azure: { name: "Azure STT", pricePerMin: 0.01, currency: "USD" },
  "deepgram-enterprise": { name: "Deepgram Enterprise", pricePerMin: 0.00383, currency: "USD" },
  soniox: { name: "Soniox", pricePerMin: 0.002, currency: "USD" },
  sarvam: { name: "Sarvam", pricePerMin: 0.50, currency: "INR" },
};

const TTS_PROVIDERS: Record<string, TtsProvider> = {
  elevenlabs: { name: "ElevenLabs", billing: "per-char", pricePer1kChars: 0.15, currency: "USD" },
  deepgram: { name: "Deepgram Aura", billing: "per-char", pricePer1kChars: 0.015, currency: "USD" },
  google: { name: "Google Cloud TTS", billing: "per-char", pricePer1kChars: 0.016, currency: "USD" },
  azure: { name: "Azure TTS", billing: "per-char", pricePer1kChars: 0.015, currency: "USD" },
  "elevenlabs-enterprise": { name: "ElevenLabs Enterprise", billing: "per-minute", pricePerMin: 1.2, pulseSec: 5, currency: "INR" },
};

const TELEPHONY_PROVIDERS: Record<string, TelephonyProvider> = {
  twilio: { name: "Twilio (US out)", pricePerMin: 0.013, currency: "USD", pulseSec: 60 },
  plivo: { name: "Plivo (US out)", pricePerMin: 0.012, currency: "USD", pulseSec: 60 },
  "plivo-enterprise": { name: "Plivo Enterprise", pricePerMin: 0.44, currency: "INR", pulseSec: 15 },
  custom: { name: "Custom", pricePerMin: 0.0, currency: "USD", pulseSec: 60 },
};

const ASSUMPTIONS = {
  turnsPerMinute: 4,
  botSpeakingRatio: 0.5,
  wordsPerMinute: 150,
  charsPerWord: 5,
  tokensPerWord: 1.33,
  averageHistoryTokens: 500,
};

const CURRENCY_SYMBOLS: Record<Currency, string> = { USD: "$", INR: "\u20B9" };

// ─── Helpers ────────────────────────────────────────────────────────────────

function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency,
  exchangeRate: number,
): number {
  if (from === to) return amount;
  if (from === "USD" && to === "INR") return amount * exchangeRate;
  return amount / exchangeRate; // INR -> USD
}

function billedSecondsForPulse(callDurations: number[], pulseSec: number): number {
  return callDurations.reduce(
    (sum, dur) => sum + Math.ceil(dur / pulseSec) * pulseSec,
    0,
  );
}

function fmtProviderRate(provider: SttProvider): string {
  const sym = CURRENCY_SYMBOLS[provider.currency];
  return `${sym}${provider.pricePerMin.toFixed(4)}/min`;
}

function fmtTtsRate(provider: TtsProvider): string {
  const sym = CURRENCY_SYMBOLS[provider.currency];
  if (provider.billing === "per-char") {
    return `${sym}${provider.pricePer1kChars.toFixed(3)}/1k chars`;
  }
  return `${sym}${provider.pricePerMin.toFixed(2)}/min (${provider.pulseSec}s pulse)`;
}

function fmtTelephonyRate(key: string, provider: TelephonyProvider): string {
  if (key === "custom") return "";
  const sym = CURRENCY_SYMBOLS[provider.currency];
  const pulse = provider.pulseSec < 60 ? ` (${provider.pulseSec}s pulse)` : "";
  return `${sym}${provider.pricePerMin.toFixed(3)}/min${pulse}`;
}

// ─── Component ──────────────────────────────────────────────────────────────

export function CostEstimatorPage() {
  const { filteredData, columnMapping } = useDashboard();

  const [genericPromptTokens, setGenericPromptTokens] = useState<number>(5000);
  const [analyticsPromptTokens, setAnalyticsPromptTokens] = useState<number>(5000);

  const [llmModel, setLlmModel] = useState<keyof typeof LLM_MODELS>("gemini-2.5-flash");
  const [sttProvider, setSttProvider] = useState<string>("deepgram-enterprise");
  const [ttsProvider, setTtsProvider] = useState<string>("elevenlabs-enterprise");
  const [telephonyProvider, setTelephonyProvider] = useState<string>("plivo-enterprise");

  const [customTelephonyRate, setCustomTelephonyRate] = useState<number>(0.01);
  const [customTelephonyCurrency, setCustomTelephonyCurrency] = useState<Currency>("USD");

  const [displayCurrency, setDisplayCurrency] = useState<Currency>("INR");
  const [exchangeRate, setExchangeRate] = useState<number>(93);

  const durCol = columnMapping.duration_sec;
  const sym = CURRENCY_SYMBOLS[displayCurrency];

  const calculations = useMemo(() => {
    const callDurations: number[] = [];

    if (durCol) {
      filteredData.forEach((r) => {
        const val = parseFloat(r[durCol]);
        if (!isNaN(val) && val > 0) {
          callDurations.push(val);
        }
      });
    }

    const totalCalls = callDurations.length;
    const totalDurationSeconds = callDurations.reduce((a, b) => a + b, 0);
    const totalMinutes = totalDurationSeconds / 60;

    const toDisplay = (amount: number, from: Currency) =>
      convertCurrency(amount, from, displayCurrency, exchangeRate);

    // 1. STT Cost
    const stt = STT_PROVIDERS[sttProvider];
    const sttCostNative = totalMinutes * stt.pricePerMin;
    const sttCost = toDisplay(sttCostNative, stt.currency);

    // 2. TTS Cost
    const tts = TTS_PROVIDERS[ttsProvider];
    const botSpeakingMinutes = totalMinutes * ASSUMPTIONS.botSpeakingRatio;
    let ttsCostNative: number;

    if (tts.billing === "per-char") {
      const totalBotChars =
        botSpeakingMinutes * ASSUMPTIONS.wordsPerMinute * ASSUMPTIONS.charsPerWord;
      ttsCostNative = (totalBotChars / 1000) * tts.pricePer1kChars;
    } else {
      // Per-minute with pulse billing per utterance
      const totalTurns = totalMinutes * ASSUMPTIONS.turnsPerMinute;
      const botSpeakingSeconds = botSpeakingMinutes * 60;
      const avgSecondsPerUtterance = totalTurns > 0 ? botSpeakingSeconds / totalTurns : 0;
      const billedPerUtterance = Math.ceil(avgSecondsPerUtterance / tts.pulseSec) * tts.pulseSec;
      const totalBilledTtsMinutes = (billedPerUtterance * totalTurns) / 60;
      ttsCostNative = totalBilledTtsMinutes * tts.pricePerMin;
    }
    const ttsCost = toDisplay(ttsCostNative, tts.currency);

    // 3. LLM Cost (always USD)
    const llm = LLM_MODELS[llmModel];
    const totalTurns = totalMinutes * ASSUMPTIONS.turnsPerMinute;
    const inputConversationalTokens =
      totalTurns * (genericPromptTokens + ASSUMPTIONS.averageHistoryTokens);
    const totalBotWords = botSpeakingMinutes * ASSUMPTIONS.wordsPerMinute;
    const outputConversationalTokens = totalBotWords * ASSUMPTIONS.tokensPerWord;

    const transcriptTokensPerCall =
      totalCalls > 0
        ? ((totalDurationSeconds / totalCalls) / 60) *
          ASSUMPTIONS.wordsPerMinute *
          ASSUMPTIONS.tokensPerWord
        : 0;

    const inputAnalyticsTokens =
      totalCalls * (analyticsPromptTokens + transcriptTokensPerCall);
    const outputAnalyticsTokens = totalCalls * 150;

    const totalInputTokens = inputConversationalTokens + inputAnalyticsTokens;
    const totalOutputTokens = outputConversationalTokens + outputAnalyticsTokens;

    const llmInputCost = (totalInputTokens / 1_000_000) * llm.inputPrice;
    const llmOutputCost = (totalOutputTokens / 1_000_000) * llm.outputPrice;
    const llmTotalCostUsd = llmInputCost + llmOutputCost;
    const llmTotalCost = toDisplay(llmTotalCostUsd, "USD");

    // 4. Telephony Cost
    const tel = TELEPHONY_PROVIDERS[telephonyProvider];
    const telRate = telephonyProvider === "custom" ? customTelephonyRate : tel.pricePerMin;
    const telCurrency = telephonyProvider === "custom" ? customTelephonyCurrency : tel.currency;
    const billedTelMinutes = billedSecondsForPulse(callDurations, tel.pulseSec) / 60;
    const telephonyCostNative = billedTelMinutes * telRate;
    const telephonyCost = toDisplay(telephonyCostNative, telCurrency);

    // Totals
    const totalEstimatedCost = sttCost + ttsCost + llmTotalCost + telephonyCost;
    const avgCostPerCall = totalCalls > 0 ? totalEstimatedCost / totalCalls : 0;

    return {
      totalCalls,
      totalMinutes,
      sttCost,
      ttsCost,
      llmInputCost: toDisplay(llmInputCost, "USD"),
      llmOutputCost: toDisplay(llmOutputCost, "USD"),
      llmTotalCost,
      telephonyCost,
      totalEstimatedCost,
      avgCostPerCall,
    };
  }, [
    filteredData,
    durCol,
    sttProvider,
    ttsProvider,
    llmModel,
    telephonyProvider,
    genericPromptTokens,
    analyticsPromptTokens,
    customTelephonyRate,
    customTelephonyCurrency,
    displayCurrency,
    exchangeRate,
  ]);

  if (!durCol) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-8 max-w-6xl mx-auto w-full">
        <h1 className="text-3xl font-bold flex items-center gap-3 mb-6">
          <Calculator className="w-8 h-8" />
          Cost Estimator
        </h1>
        <div className="bg-destructive/10 text-destructive border border-destructive/20 p-4 rounded-lg flex gap-3 items-start">
          <AlertCircle className="h-5 w-5 mt-0.5" />
          <div>
            <h3 className="font-semibold mb-1">Missing Duration Mapping</h3>
            <p className="text-sm opacity-90">
              You need to map the "duration_sec" column in the Mapping page to use
              the Cost Estimator.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto w-full space-y-8">
      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Calculator className="w-8 h-8 text-primary" />
            Cost Estimator
          </h1>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/25">
            In Development
          </span>
        </div>
        <p className="text-muted-foreground mt-2">
          Estimate campaign running costs based on your selected providers,
          prompts, and real call durations from the uploaded data.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Configuration */}
        <div className="lg:col-span-5 space-y-6">
          {/* Currency Settings */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-primary" />
                Currency
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4 items-end">
                <div className="flex-1 space-y-2">
                  <Label>Display Currency</Label>
                  <Select
                    value={displayCurrency}
                    onValueChange={(v) => setDisplayCurrency(v as Currency)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">$ USD</SelectItem>
                      <SelectItem value="INR">{"\u20B9"} INR</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 space-y-2">
                  <Label>Exchange Rate (1 USD = ? INR)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    min={1}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-primary" />
                Prompt Parameters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Generic Prompt Tokens (System Prompt)</Label>
                <Input
                  type="number"
                  value={genericPromptTokens}
                  onChange={(e) =>
                    setGenericPromptTokens(Number(e.target.value))
                  }
                  min={1}
                />
                <p className="text-xs text-muted-foreground">
                  The base instructions for the bot, sent on every turn.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Analytics Prompt Tokens</Label>
                <Input
                  type="number"
                  value={analyticsPromptTokens}
                  onChange={(e) =>
                    setAnalyticsPromptTokens(Number(e.target.value))
                  }
                  min={1}
                />
                <p className="text-xs text-muted-foreground">
                  The prompt used to extract intents/dispositions post-call.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <PieChart className="w-5 h-5 text-primary" />
                Provider Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>LLM Model</Label>
                <Select
                  value={llmModel}
                  onValueChange={(v: keyof typeof LLM_MODELS) => setLlmModel(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(LLM_MODELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.name} (${v.inputPrice} in / ${v.outputPrice} out per
                        1M)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Speech-to-Text (STT) Provider</Label>
                <Select
                  value={sttProvider}
                  onValueChange={setSttProvider}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STT_PROVIDERS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.name} ({fmtProviderRate(v)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Text-to-Speech (TTS) Provider</Label>
                <Select
                  value={ttsProvider}
                  onValueChange={setTtsProvider}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(TTS_PROVIDERS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.name} ({fmtTtsRate(v)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Telephony / SIP Provider</Label>
                <Select
                  value={telephonyProvider}
                  onValueChange={setTelephonyProvider}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(TELEPHONY_PROVIDERS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.name}{" "}
                        {fmtTelephonyRate(k, v) && `(${fmtTelephonyRate(k, v)})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {telephonyProvider === "custom" && (
                  <div className="mt-2 pl-4 border-l-2 border-primary/20 space-y-2">
                    <div className="flex gap-3 items-end">
                      <div className="flex-1">
                        <Label className="text-xs">Rate per Minute</Label>
                        <Input
                          type="number"
                          step="0.001"
                          value={customTelephonyRate}
                          onChange={(e) =>
                            setCustomTelephonyRate(Number(e.target.value))
                          }
                          className="mt-1 h-8 text-sm"
                        />
                      </div>
                      <div className="w-24">
                        <Label className="text-xs">Currency</Label>
                        <Select
                          value={customTelephonyCurrency}
                          onValueChange={(v) => setCustomTelephonyCurrency(v as Currency)}
                        >
                          <SelectTrigger className="mt-1 h-8 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="USD">USD</SelectItem>
                            <SelectItem value="INR">INR</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Dashboard */}
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  {displayCurrency === "INR" ? (
                    <IndianRupee className="w-4 h-4" />
                  ) : (
                    <DollarSign className="w-4 h-4" />
                  )}
                  Total Estimated Cost
                </div>
                <div className="text-4xl font-extrabold text-foreground">
                  {sym}{calculations.totalEstimatedCost.toFixed(2)}
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  For {calculations.totalCalls.toLocaleString()} connected calls
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="text-muted-foreground mb-2">
                  Average Cost Per Call
                </div>
                <div className="text-4xl font-extrabold text-foreground">
                  {sym}{calculations.avgCostPerCall.toFixed(3)}
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  ~{(calculations.totalMinutes / (calculations.totalCalls || 1)).toFixed(2)} mins avg duration
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Cost Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {[
                {
                  label: "LLM (Inference & Analytics)",
                  value: calculations.llmTotalCost,
                  color: "bg-blue-500",
                },
                {
                  label: "Text-to-Speech (TTS)",
                  value: calculations.ttsCost,
                  color: "bg-purple-500",
                },
                {
                  label: "Speech-to-Text (STT)",
                  value: calculations.sttCost,
                  color: "bg-emerald-500",
                },
                {
                  label: "Telephony (SIP/Trunk)",
                  value: calculations.telephonyCost,
                  color: "bg-amber-500",
                },
              ].map((item) => (
                <div key={item.label} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-foreground">
                      {item.label}
                    </span>
                    <span className="font-semibold text-foreground">
                      {sym}{item.value.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} transition-all duration-500 ease-in-out`}
                      style={{
                        width: `${
                          calculations.totalEstimatedCost > 0
                            ? (item.value / calculations.totalEstimatedCost) *
                              100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground text-right">
                    {calculations.totalEstimatedCost > 0
                      ? ((item.value / calculations.totalEstimatedCost) * 100).toFixed(1)
                      : "0.0"}
                    %
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="text-xs text-muted-foreground bg-muted/30 p-4 rounded-lg">
            <p className="font-semibold mb-1">Assumptions used in estimates:</p>
            <ul className="list-disc list-inside space-y-1 opacity-80">
              <li>{ASSUMPTIONS.turnsPerMinute} bot turns per minute</li>
              <li>{ASSUMPTIONS.botSpeakingRatio * 100}% of call duration is bot speaking</li>
              <li>{ASSUMPTIONS.wordsPerMinute} words per minute speaking rate</li>
              <li>{ASSUMPTIONS.averageHistoryTokens} average tokens of chat history per turn</li>
              <li>STT charged on exact call duration</li>
              <li>TTS per-minute providers billed per utterance with pulse rounding</li>
              <li>Telephony billed per call with pulse rounding (varies by provider)</li>
              <li>LLM prices are in USD; all costs converted at the configured exchange rate</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
