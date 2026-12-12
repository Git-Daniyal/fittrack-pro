# FitTrack Pro User Guide & Formulas Reference

## Automatic Calculation Formulas

### 1. Food Nutrient Multiplier
Every nutrient (calories, protein, carbs, fat, fiber, sodium) is stored per 100g in the database.
$$\text{Nutrient}_{\text{total}} = \text{Nutrient}_{\text{per 100g}} \times \frac{\text{Quantity (g)}}{100}$$
*Example: 180 kcal per 100g × 150g = 270 kcal.*

### 2. Screening Body Mass Index (BMI)
$$\text{BMI} = \frac{\text{Weight (kg)}}{\left(\frac{\text{Height (cm)}}{100}\right)^2}$$
- Underweight: $< 18.5$
- Normal: $18.5 - 24.9$
- Overweight: $25.0 - 29.9$
- Obese: $\ge 30.0$

### 3. Body Fat Estimate
- **US Navy Circumference Method** (when waist, neck, and hip measurements are available):
  $$\text{Body Fat \% (Male)} = 495 / (1.0324 - 0.19077 \cdot \log_{10}(\text{waist} - \text{neck}) + 0.15456 \cdot \log_{10}(\text{height})) - 450$$
- **Deurenberg BMI Estimate** (fallback when circumferences are missing):
  $$\text{Body Fat \%} = 1.2 \cdot \text{BMI} + 0.23 \cdot \text{Age} - 10.8 \cdot \text{SexFactor} - 5.4$$
  *(SexFactor = 1 for male, 0 for female)*

### 4. MET Workout Calories
$$\text{Calories Burned} = \text{MET} \times \text{Weight (kg)} \times \left(\frac{\text{Duration (min)}}{60}\right)$$

---

## Offline-First Workflow
1. When disconnected from the internet, a banner indicates **Offline Mode**.
2. Users can create, update, or delete workouts, meals, water, sleep, goals, and progress.
3. Every operation is assigned a unique UUID `operationId` and saved in browser IndexedDB.
4. When internet returns, click **Sync Now** (or auto-sync) to push pending records to the backend.
