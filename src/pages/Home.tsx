import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Routes, Route } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { callAIAgent, uploadFiles } from '@/utils/aiAgent'
import {
  Home as HomeIcon,
  Plus,
  History,
  Camera,
  Upload,
  Send,
  Loader2,
  Trash2,
  Edit2,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ============================================================================
// AGENT CONFIGURATION
// ============================================================================
const AGENT_ID = '6980a9c6d36f070193f61dcd'

// ============================================================================
// TYPES (from actual_test_response in schema)
// ============================================================================
interface FoodItem {
  name: string
  calories: number
  protein: number
  carbs: number
  fats: number
  portion: string
}

interface FoodAnalysisResult {
  meal_name: string
  total_calories: number
  total_protein: number
  total_carbs: number
  total_fats: number
  food_items: FoodItem[]
  confidence?: string
  notes?: string
}

interface Meal {
  id: string
  timestamp: string
  image: string // base64
  meal_name: string
  total_calories: number
  total_protein: number
  total_carbs: number
  total_fats: number
  food_items: FoodItem[]
}

// ============================================================================
// LOCALSTORAGE HELPERS
// ============================================================================
const STORAGE_KEY = 'caloriesnap_meals'
const DAILY_GOAL = 2000 // default daily calorie goal

function getMeals(): Meal[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function saveMeal(meal: Meal) {
  const meals = getMeals()
  meals.unshift(meal) // Add to beginning
  localStorage.setItem(STORAGE_KEY, JSON.stringify(meals))
}

function deleteMeal(id: string) {
  const meals = getMeals().filter(m => m.id !== id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(meals))
}

function getTodayMeals(): Meal[] {
  const meals = getMeals()
  const today = new Date().toDateString()
  return meals.filter(m => new Date(m.timestamp).toDateString() === today)
}

function getMealsByDate(date: Date): Meal[] {
  const meals = getMeals()
  const targetDate = date.toDateString()
  return meals.filter(m => new Date(m.timestamp).toDateString() === targetDate)
}

function getDailyTotals(date: Date) {
  const meals = getMealsByDate(date)
  return meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + meal.total_calories,
      protein: acc.protein + meal.total_protein,
      carbs: acc.carbs + meal.total_carbs,
      fats: acc.fats + meal.total_fats,
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0 }
  )
}

// ============================================================================
// DASHBOARD PAGE
// ============================================================================
function DashboardPage() {
  const navigate = useNavigate()
  const [meals, setMeals] = useState<Meal[]>([])
  const [totals, setTotals] = useState({ calories: 0, protein: 0, carbs: 0, fats: 0 })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    const todayMeals = getTodayMeals()
    setMeals(todayMeals)
    const dailyTotals = getDailyTotals(new Date())
    setTotals(dailyTotals)
  }

  const handleDeleteMeal = (id: string) => {
    deleteMeal(id)
    loadData()
  }

  const progressPercent = Math.min((totals.calories / DAILY_GOAL) * 100, 100)

  return (
    <div className="min-h-screen bg-white pb-24">
      {/* Header with circular progress */}
      <div className="sticky top-0 z-10 bg-gradient-to-r from-green-500 to-green-600 text-white p-6 shadow-lg">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold">Today's Progress</h1>
            <p className="text-green-100 text-sm">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </p>
          </div>
          <div className="relative">
            <svg className="w-24 h-24 transform -rotate-90">
              <circle
                cx="48"
                cy="48"
                r="40"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="48"
                cy="48"
                r="40"
                stroke="white"
                strokeWidth="8"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 40}`}
                strokeDashoffset={`${2 * Math.PI * 40 * (1 - progressPercent / 100)}`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-2xl font-bold">{totals.calories}</div>
              <div className="text-xs text-green-100">/{DAILY_GOAL}</div>
            </div>
          </div>
        </div>

        {/* Quick Stats Row */}
        <div className="flex gap-3 mt-4 max-w-2xl mx-auto">
          <Badge variant="secondary" className="flex-1 bg-white/20 text-white border-0 py-2 justify-center">
            <span className="font-semibold">{totals.protein}g</span>
            <span className="ml-1 text-xs">Protein</span>
          </Badge>
          <Badge variant="secondary" className="flex-1 bg-white/20 text-white border-0 py-2 justify-center">
            <span className="font-semibold">{totals.carbs}g</span>
            <span className="ml-1 text-xs">Carbs</span>
          </Badge>
          <Badge variant="secondary" className="flex-1 bg-white/20 text-white border-0 py-2 justify-center">
            <span className="font-semibold">{totals.fats}g</span>
            <span className="ml-1 text-xs">Fats</span>
          </Badge>
        </div>
      </div>

      {/* Meals List */}
      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {meals.length === 0 ? (
          <Card className="mt-8 border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Camera className="h-12 w-12 text-gray-300 mb-3" />
              <p className="text-gray-500 mb-2">No meals logged today</p>
              <p className="text-sm text-gray-400 mb-4">Start tracking by adding your first meal</p>
              <Button onClick={() => navigate('/add-meal')} className="bg-green-500 hover:bg-green-600">
                <Plus className="h-4 w-4 mr-2" />
                Add First Meal
              </Button>
            </CardContent>
          </Card>
        ) : (
          meals.map((meal) => (
            <Card key={meal.id} className="overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <div className="flex">
                {/* Thumbnail */}
                <div className="w-24 h-24 bg-gray-100 flex-shrink-0">
                  <img
                    src={meal.image}
                    alt={meal.meal_name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Content */}
                <div className="flex-1 p-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">{meal.meal_name}</h3>
                      <p className="text-sm text-gray-500">
                        {new Date(meal.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="text-lg font-bold text-green-600">{meal.total_calories}</div>
                        <div className="text-xs text-gray-500">cal</div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteMeal(meal.id)}
                        className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Food Pills */}
                  <div className="flex flex-wrap gap-1 mt-2">
                    {meal.food_items.slice(0, 3).map((item, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {item.name}
                      </Badge>
                    ))}
                    {meal.food_items.length > 3 && (
                      <Badge variant="outline" className="text-xs">
                        +{meal.food_items.length - 3} more
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Floating Add Button */}
      <Button
        onClick={() => navigate('/add-meal')}
        className="fixed bottom-20 right-6 h-14 w-14 rounded-full shadow-lg bg-green-500 hover:bg-green-600 p-0"
      >
        <Plus className="h-6 w-6" />
      </Button>
    </div>
  )
}

// ============================================================================
// ADD MEAL PAGE
// ============================================================================
function AddMealPage() {
  const navigate = useNavigate()
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState<FoodAnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [chatMessage, setChatMessage] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setImageFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
      setAnalysis(null)
      setError(null)
    }
  }

  const handleCamera = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.capture = 'environment'
    input.onchange = (e: any) => {
      const file = e.target.files?.[0]
      if (file) {
        setImageFile(file)
        const reader = new FileReader()
        reader.onloadend = () => {
          setImagePreview(reader.result as string)
        }
        reader.readAsDataURL(file)
        setAnalysis(null)
        setError(null)
      }
    }
    input.click()
  }

  const handleAnalyze = async () => {
    if (!imageFile) {
      setError('Please select an image first')
      return
    }

    setAnalyzing(true)
    setError(null)

    try {
      // Upload image first
      const uploadResult = await uploadFiles(imageFile)

      if (!uploadResult.success || uploadResult.asset_ids.length === 0) {
        setError('Failed to upload image')
        setAnalyzing(false)
        return
      }

      // Call agent with uploaded image
      const result = await callAIAgent(
        'Analyze this food image and provide nutritional information',
        AGENT_ID,
        { assets: uploadResult.asset_ids }
      )

      if (result.success && result.response.status === 'success') {
        setAnalysis(result.response.result as FoodAnalysisResult)
      } else {
        setError(result.response.message || 'Analysis failed')
      }
    } catch (err) {
      setError('Network error occurred')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleChatModification = async () => {
    if (!chatMessage.trim() || !analysis) return

    setChatLoading(true)
    setError(null)

    try {
      const result = await callAIAgent(
        `Current meal analysis: ${JSON.stringify(analysis)}. User modification request: ${chatMessage}. Please provide updated nutritional information.`,
        AGENT_ID
      )

      if (result.success && result.response.status === 'success') {
        setAnalysis(result.response.result as FoodAnalysisResult)
        setChatMessage('')
      } else {
        setError(result.response.message || 'Modification failed')
      }
    } catch (err) {
      setError('Network error occurred')
    } finally {
      setChatLoading(false)
    }
  }

  const handleSaveMeal = () => {
    if (!analysis || !imagePreview) return

    const meal: Meal = {
      id: `meal-${Date.now()}`,
      timestamp: new Date().toISOString(),
      image: imagePreview,
      meal_name: analysis.meal_name,
      total_calories: analysis.total_calories,
      total_protein: analysis.total_protein,
      total_carbs: analysis.total_carbs,
      total_fats: analysis.total_fats,
      food_items: analysis.food_items,
    }

    saveMeal(meal)
    navigate('/')
  }

  const handleRemoveFoodItem = (index: number) => {
    if (!analysis) return

    const updatedItems = analysis.food_items.filter((_, i) => i !== index)
    const newTotals = updatedItems.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
        fats: acc.fats + item.fats,
      }),
      { calories: 0, protein: 0, carbs: 0, fats: 0 }
    )

    setAnalysis({
      ...analysis,
      food_items: updatedItems,
      total_calories: newTotals.calories,
      total_protein: newTotals.protein,
      total_carbs: newTotals.carbs,
      total_fats: newTotals.fats,
    })
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            className="text-gray-600"
          >
            <ChevronLeft className="h-5 w-5 mr-1" />
            Back
          </Button>
          <h1 className="text-lg font-semibold text-gray-900">Add Meal</h1>
          <div className="w-16" />
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Image Upload Area */}
        <Card>
          <CardContent className="p-6">
            {imagePreview ? (
              <div className="space-y-4">
                <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-100">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setImagePreview(null)
                      setImageFile(null)
                      setAnalysis(null)
                    }}
                    className="absolute top-2 right-2 bg-white/90 hover:bg-white"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {!analysis && (
                  <Button
                    onClick={handleAnalyze}
                    disabled={analyzing}
                    className="w-full bg-green-500 hover:bg-green-600"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Analyzing Food...
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4 mr-2" />
                        Analyze Food
                      </>
                    )}
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center">
                  <Camera className="h-12 w-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 mb-4">Take a photo or upload an image</p>
                  <div className="flex gap-3 justify-center">
                    <Button onClick={handleCamera} variant="outline">
                      <Camera className="h-4 w-4 mr-2" />
                      Camera
                    </Button>
                    <Button onClick={() => document.getElementById('file-upload')?.click()} variant="outline">
                      <Upload className="h-4 w-4 mr-2" />
                      Upload
                    </Button>
                  </div>
                  <input
                    id="file-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Analysis Results */}
        {analysis && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{analysis.meal_name}</span>
                <Badge className="bg-green-500 text-white">
                  {analysis.total_calories} cal
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Macros */}
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{analysis.total_protein}g</div>
                  <div className="text-xs text-blue-600">Protein</div>
                </div>
                <div className="text-center p-3 bg-orange-50 rounded-lg">
                  <div className="text-2xl font-bold text-orange-600">{analysis.total_carbs}g</div>
                  <div className="text-xs text-orange-600">Carbs</div>
                </div>
                <div className="text-center p-3 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">{analysis.total_fats}g</div>
                  <div className="text-xs text-purple-600">Fats</div>
                </div>
              </div>

              <Separator />

              {/* Food Items */}
              <div className="space-y-2">
                <h4 className="font-semibold text-sm text-gray-700">Food Items</h4>
                {analysis.food_items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{item.name}</div>
                      <div className="text-xs text-gray-500">
                        {item.portion} • {item.calories} cal
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveFoodItem(idx)}
                      className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {analysis.notes && (
                <>
                  <Separator />
                  <p className="text-sm text-gray-600 italic">{analysis.notes}</p>
                </>
              )}

              {/* Chat Modification */}
              <Separator />
              <div className="space-y-2">
                <h4 className="font-semibold text-sm text-gray-700">Make Adjustments</h4>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., add extra cheese, remove sauce..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !chatLoading) {
                        handleChatModification()
                      }
                    }}
                  />
                  <Button
                    onClick={handleChatModification}
                    disabled={chatLoading || !chatMessage.trim()}
                    size="sm"
                    className="bg-green-500 hover:bg-green-600"
                  >
                    {chatLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Save Button */}
              <Button
                onClick={handleSaveMeal}
                className="w-full bg-green-500 hover:bg-green-600"
              >
                Save Meal
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

// ============================================================================
// HISTORY PAGE
// ============================================================================
function HistoryPage() {
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [meals, setMeals] = useState<Meal[]>([])
  const [dailyTotals, setDailyTotals] = useState({ calories: 0, protein: 0, carbs: 0, fats: 0 })

  // Get last 14 days for calendar
  const dates = Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - i)
    return d
  }).reverse()

  useEffect(() => {
    loadDateData()
  }, [selectedDate])

  const loadDateData = () => {
    const dateMeals = getMealsByDate(selectedDate)
    setMeals(dateMeals)
    const totals = getDailyTotals(selectedDate)
    setDailyTotals(totals)
  }

  const handleDeleteMeal = (id: string) => {
    deleteMeal(id)
    loadDateData()
  }

  const isToday = (date: Date) => date.toDateString() === new Date().toDateString()

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <h1 className="text-lg font-semibold text-gray-900">History</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto">
        {/* Calendar Strip */}
        <div className="bg-white border-b">
          <ScrollArea className="w-full">
            <div className="flex gap-2 p-4">
              {dates.map((date) => {
                const dayTotals = getDailyTotals(date)
                const isSelected = date.toDateString() === selectedDate.toDateString()

                return (
                  <button
                    key={date.toISOString()}
                    onClick={() => setSelectedDate(date)}
                    className={cn(
                      'flex-shrink-0 w-16 rounded-lg p-2 text-center transition-colors',
                      isSelected
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 hover:bg-gray-200'
                    )}
                  >
                    <div className="text-xs font-medium">
                      {date.toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                    <div className="text-xl font-bold">
                      {date.getDate()}
                    </div>
                    <div className="text-xs mt-1">
                      {dayTotals.calories > 0 ? `${dayTotals.calories}` : '-'}
                    </div>
                  </button>
                )
              })}
            </div>
          </ScrollArea>
        </div>

        {/* Selected Date Summary */}
        <div className="p-4">
          <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white border-0">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">
                  {isToday(selectedDate) ? 'Today' : selectedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                </h3>
                <div className="text-2xl font-bold">{dailyTotals.calories} cal</div>
              </div>
              <div className="flex gap-4 text-sm">
                <div>
                  <span className="text-green-100">Protein:</span>
                  <span className="ml-1 font-semibold">{dailyTotals.protein}g</span>
                </div>
                <div>
                  <span className="text-green-100">Carbs:</span>
                  <span className="ml-1 font-semibold">{dailyTotals.carbs}g</span>
                </div>
                <div>
                  <span className="text-green-100">Fats:</span>
                  <span className="ml-1 font-semibold">{dailyTotals.fats}g</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Meals for Selected Date */}
          <div className="mt-4 space-y-3">
            {meals.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                  <p className="text-gray-500 text-sm">No meals logged on this date</p>
                </CardContent>
              </Card>
            ) : (
              meals.map((meal) => (
                <Card key={meal.id} className="overflow-hidden">
                  <div className="flex">
                    <div className="w-20 h-20 bg-gray-100 flex-shrink-0">
                      <img
                        src={meal.image}
                        alt={meal.meal_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 p-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-sm">{meal.meal_name}</h4>
                          <p className="text-xs text-gray-500">
                            {new Date(meal.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                          </p>
                          <div className="flex gap-2 mt-1 text-xs text-gray-600">
                            <span>P: {meal.total_protein}g</span>
                            <span>C: {meal.total_carbs}g</span>
                            <span>F: {meal.total_fats}g</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <div className="font-bold text-green-600">{meal.total_calories}</div>
                            <div className="text-xs text-gray-500">cal</div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteMeal(meal.id)}
                            className="h-7 w-7 p-0 text-gray-400 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// BOTTOM NAVIGATION
// ============================================================================
function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  const navItems = [
    { path: '/', label: 'Dashboard', icon: HomeIcon },
    { path: '/add-meal', label: 'Add Meal', icon: Plus },
    { path: '/history', label: 'History', icon: History },
  ]

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg z-20">
      <div className="flex max-w-2xl mx-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path
          const Icon = item.icon

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                'flex-1 flex flex-col items-center justify-center py-3 transition-colors',
                isActive
                  ? 'text-green-500'
                  : 'text-gray-400 hover:text-gray-600'
              )}
            >
              <Icon className="h-6 w-6" />
              <span className="text-xs mt-1 font-medium">{item.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================
export default function Home() {
  return (
    <div className="relative">
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/add-meal" element={<AddMealPage />} />
        <Route path="/history" element={<HistoryPage />} />
      </Routes>
      <BottomNav />
    </div>
  )
}
