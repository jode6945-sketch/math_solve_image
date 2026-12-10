const express = require('express');
const axios = require('axios');
const multer = require('multer');

const app = express();
// استخدام متغير البيئة PORT للنشر على الإنترنت، أو 3000 محلياً
const PORT = process.env.PORT || 3000;

// تخزين الصور في الذاكرة (RAM) فقط - لا يتم حفظها على القرص
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// 1. الواجهة الأمامية (Frontend)
// ==========================================
const htmlContent = `
<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Mechanics Solver</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, sans-serif; background: #f4f7f6; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; color: #333; padding: 20px; }
        .card { background: white; padding: 30px; border-radius: 12px; box-shadow: 0 8px 20px rgba(0,0,0,0.1); width: 100%; max-width: 600px; text-align: center; }
        h2 { margin-top: 0; color: #0056b3; }
        
        /* تنسيق حقل إدخال مفتاح API */
        .input-group { text-align: left; margin-bottom: 20px; }
        .input-group label { font-size: 14px; font-weight: bold; color: #555; margin-bottom: 5px; display: block; }
        .input-group input { width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 6px; font-size: 14px; box-sizing: border-box; }
        .input-group input:focus { border-color: #0056b3; outline: none; }
        
        input[type="file"] { display: none; }
        .btn { background: #0056b3; color: white; border: none; padding: 12px; font-size: 16px; border-radius: 8px; cursor: pointer; width: 100%; margin-bottom: 10px; font-weight: bold; transition: 0.3s; }
        .btn:hover { background: #004494; }
        .btn:disabled { background: #ccc; cursor: not-allowed; }
        #preview { max-width: 100%; max-height: 200px; border-radius: 8px; margin: 10px 0; display: none; border: 2px dashed #ccc; }
        #status { margin: 15px 0; font-size: 14px; color: #666; min-height: 20px; }
        
        /* تنسيق عرض خطوات الحل */
        #result { 
            display: none; background: #f8fafc; color: #1e293b; padding: 20px; border-radius: 8px; 
            font-size: 15px; text-align: left; white-space: pre-wrap; border: 1px solid #cbd5e1; 
            line-height: 1.6; margin-top: 20px;
        }
        .loader { border: 4px solid #f3f3f3; border-top: 4px solid #0056b3; border-radius: 50%; width: 24px; height: 24px; animation: spin 1s linear infinite; margin: 0 auto; display: none; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    </style>
</head>
<body>
    <div class="card">
        <h2>AI Mechanics Solver</h2>
        
        <!-- حقل إدخال مفتاح API -->
        <div class="input-group">
            <label for="apiKeyInput">DeepSeek API Key (starts with sk-)</label>
            <input type="password" id="apiKeyInput" placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxx" oninput="checkInputs()">
        </div>

        <input type="file" id="fileInput" accept="image/*" onchange="checkInputs()">
        <button class="btn" onclick="document.getElementById('fileInput').click()">📸 Choose Image</button>
        
        <img id="preview" alt="Preview">
        
        <button class="btn" id="solveBtn" onclick="solve()" disabled>⚡ Get Solution & Steps</button>
        
        <div class="loader" id="loader"></div>
        <div id="status"></div>
        
        <div id="result"></div>
    </div>

    <script>
        let selectedFile = null;
        const fileInput = document.getElementById('fileInput');
        const preview = document.getElementById('preview');
        const solveBtn = document.getElementById('solveBtn');
        const status = document.getElementById('status');
        const loader = document.getElementById('loader');
        const result = document.getElementById('result');
        const apiKeyInput = document.getElementById('apiKeyInput');

        // تفعيل زر الحل فقط إذا كان هناك صورة ومفتاح API
        function checkInputs() {
            const key = apiKeyInput.value.trim();
            if (selectedFile && key.length > 10) {
                solveBtn.disabled = false;
            } else {
                solveBtn.disabled = true;
            }
        }

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                selectedFile = file;
                const reader = new FileReader();
                reader.onload = (event) => {
                    preview.src = event.target.result;
                    preview.style.display = 'block';
                    result.style.display = 'none';
                    status.innerText = 'Image ready for analysis.';
                    checkInputs();
                };
                reader.readAsDataURL(file);
            }
        });

        async function solve() {
            const apiKey = apiKeyInput.value.trim();
            if (!selectedFile || !apiKey) return;
            
            solveBtn.disabled = true;
            loader.style.display = 'block';
            status.innerText = 'Analyzing diagram with DeepSeek AI...';
            result.style.display = 'none';

            const formData = new FormData();
            formData.append('image', selectedFile);
            formData.append('apiKey', apiKey);

            try {
                const response = await fetch('/api/solve', {
                    method: 'POST',
                    body: formData
                });
                
                const data = await response.json();
                
                if (response.ok) {
                    status.innerText = '✅ Solution found successfully';
                    result.style.display = 'block';
                    result.innerText = data.solution; 
                } else {
                    status.innerText = '❌ Error: ' + data.error;
                }
            } catch (err) {
                status.innerText = '❌ Failed to connect to the server.';
            } finally {
                loader.style.display = 'none';
                checkInputs();
            }
        }
    </script>
</body>
</html>
`;

app.get('/', (req, res) => {
    res.send(htmlContent);
});

// ==========================================
// 2. الخادم الخلفي ومعالجة الذكاء الاصطناعي
// ==========================================
app.post('/api/solve', upload.single('image'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No image received.' });
    
    const userApiKey = req.body.apiKey;
    if (!userApiKey || !userApiKey.startsWith('sk-')) {
        return res.status(400).json({ error: 'Invalid or missing API Key.' });
    }

    try {
        const base64Image = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype;

        // تعليمات صارمة لطلب خطوات الحل
        const prompt = `
            You are an expert in Engineering Mechanics (Statics).
            Analyze the attached image of a Moment or Free-Body Diagram problem.
            
            Please provide a detailed, step-by-step solution. Follow this structure:
            1. Extract Given Values: List the Force (F), Distance (L), and Angle (θ) clearly.
            2. Formula: State the formula being used (e.g., M = F * d, or Varignon's Theorem).
            3. Calculation Steps: Show the substitution of values and the math.
            4. Final Answer: Provide the final result clearly with the correct unit.
            
            Keep the text clean and use line breaks so it's easy to read. Do not use complex markdown symbols like bold asterisks, just plain text.
        `;

        const response = await axios.post(
            'https://api.deepseek.com/chat/completions',
            {
                model: 'deepseek-chat', 
                messages: [
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: prompt },
                            {
                                type: 'image_url',
                                image_url: { url: `data:${mimeType};base64,${base64Image}` }
                            }
                        ]
                    }
                ],
                max_tokens: 800, 
                temperature: 0.1 
            },
            {
                headers: {
                    'Authorization': `Bearer ${userApiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const solution = response.data.choices[0].message.content;
        res.json({ solution: solution });

    } catch (error) {
        console.error('API Error:', error.response ? error.response.data : error.message);
        const errorMsg = error.response && error.response.data && error.response.data.error 
                         ? error.response.data.error.message 
                         : 'An error occurred while processing the image.';
        res.status(500).json({ error: errorMsg });
    }
});

// تشغيل الخادم
app.listen(PORT, () => {
    console.log(`✅ App is running! Open your browser at: http://localhost:${PORT}`);
});
