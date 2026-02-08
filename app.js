// ==================== 全局状态管理 ====================
const state = {
    records: [],
    currentType: 'expense',
    currentRecord: null,
    trendChart: null,
    categoryChart: null,
    appToken: null,
    tableId: null,
    tableFields: null
};

// ==================== 初始化 ====================
document.addEventListener('DOMContentLoaded', () => {
    // 检测 Safari 隐私模式
    try {
        localStorage.setItem('test', 'test');
        localStorage.removeItem('test');
    } catch (e) {
        setTimeout(() => {
            showToast('⚠️ 检测到隐私模式已开启，部分功能可能无法正常使用', 'info');
        }, 1000);
    }

    // Safari 浏览器提示
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    if (isSafari) {
        console.log('检测到Safari浏览器');
        console.log('如遇问题，请尝试：1. 关闭隐私模式 2. 清除缓存 3. 或使用其他浏览器');
    }

    loadRecords();
    loadSettings();
    initializeUI();
    initializeCharts();
    updateQuickStats();
});

// ==================== UI 初始化 ====================
function initializeUI() {
    // 设置默认日期为今天
    document.getElementById('date').valueAsDate = new Date();

    // 设置默认月份筛选为当前月
    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    document.getElementById('filter-month').value = yearMonth;

    // 初始化分类选项
    initializeCategories();

    // 绑定标签页切换
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    // 绑定收支类型切换
    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => switchType(btn.dataset.type));
    });

    // 绑定按钮事件
    document.getElementById('save-btn').addEventListener('click', saveRecord);
    document.getElementById('sync-btn').addEventListener('click', syncToFeishu);
    document.getElementById('test-connection-btn').addEventListener('click', testConnection);
    document.getElementById('view-fields-btn').addEventListener('click', viewFields);
    document.getElementById('save-settings-btn').addEventListener('click', saveSettings);
    document.getElementById('export-btn').addEventListener('click', exportData);
    document.getElementById('import-btn').addEventListener('click', () => {
        document.getElementById('import-file').click();
    });
    document.getElementById('import-file').addEventListener('change', importData);
    document.getElementById('clear-all-btn').addEventListener('click', clearAllRecords);

    // 绑定筛选事件
    document.getElementById('filter-type').addEventListener('change', renderRecordsList);
    document.getElementById('filter-month').addEventListener('change', renderRecordsList);
    document.getElementById('analysis-period').addEventListener('change', updateAnalysis);
}

function initializeCategories() {
    const categories = {
        expense: ['🍜 餐饮', '🚗 交通', '🛒 购物', '🎮 娱乐', '📱 通讯', '🏠 居住', '💊 医疗', '📚 教育', '✈️ 旅行', '🎁 礼物', '💼 其他'],
        income: ['💰 工资', '📈 奖金', '💵 兼职', '📦 收礼', '💎 其他']
    };
    updateCategoryOptions(categories[state.currentType]);
}

function updateCategoryOptions(categories) {
    const select = document.getElementById('category');
    select.innerHTML = '<option value="">请选择分类</option>';
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        select.appendChild(option);
    });
}

function switchTab(tabName) {
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `${tabName}-section`);
    });

    if (tabName === 'list') {
        renderRecordsList();
    } else if (tabName === 'analysis') {
        updateAnalysis();
    }
}

function switchType(type) {
    state.currentType = type;
    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.type === type);
    });
    initializeCategories();
}

// ==================== 记录管理 ====================
function loadRecords() {
    const data = localStorage.getItem('expenseRecords');
    if (data) {
        state.records = JSON.parse(data);
        renderRecordsList();
    }
}

function saveRecord() {
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const date = document.getElementById('date').value;
    const note = document.getElementById('note').value.trim();

    if (!amount || amount <= 0) {
        showToast('请输入有效金额', 'error');
        return;
    }

    if (!category) {
        showToast('请选择分类', 'error');
        return;
    }

    if (!date) {
        showToast('请选择日期', 'error');
        return;
    }

    const record = {
        id: Date.now(),
        type: state.currentType,
        amount: amount,
        category: category,
        date: date,
        note: note,
        synced: false,
        createdAt: new Date().toISOString()
    };

    if (state.currentRecord) {
        // 更新现有记录
        const index = state.records.findIndex(r => r.id === state.currentRecord.id);
        if (index !== -1) {
            record.id = state.currentRecord.id;
            record.synced = state.currentRecord.synced;
            state.records[index] = record;
            state.currentRecord = null;
        }
    } else {
        // 添加新记录
        state.records.unshift(record);
    }

    localStorage.setItem('expenseRecords', JSON.stringify(state.records));
    clearForm();
    updateQuickStats();
    renderRecordsList();
    showToast('保存成功', 'success');
}

function editRecord(id) {
    const record = state.records.find(r => r.id === id);
    if (!record) return;

    state.currentRecord = record;
    switchType(record.type);
    document.getElementById('amount').value = record.amount;
    document.getElementById('category').value = record.category;
    document.getElementById('date').value = record.date;
    document.getElementById('note').value = record.note || '';

    switchTab('record');
    document.getElementById('save-btn').innerHTML = '<span class="btn-icon">💾</span>更新记录';
}

function deleteRecord(id) {
    if (!confirm('确定要删除这条记录吗？')) return;

    state.records = state.records.filter(r => r.id !== id);
    localStorage.setItem('expenseRecords', JSON.stringify(state.records));
    renderRecordsList();
    updateQuickStats();
    showToast('删除成功', 'success');
}

function clearForm() {
    document.getElementById('amount').value = '';
    document.getElementById('category').value = '';
    document.getElementById('date').valueAsDate = new Date();
    document.getElementById('note').value = '';
    state.currentRecord = null;
    document.getElementById('save-btn').innerHTML = '<span class="btn-icon">💾</span>保存记录';
}

function renderRecordsList() {
    const container = document.getElementById('records-list');
    const filterType = document.getElementById('filter-type').value;
    const filterMonth = document.getElementById('filter-month').value;

    let filteredRecords = [...state.records];

    if (filterType !== 'all') {
        filteredRecords = filteredRecords.filter(r => r.type === filterType);
    }

    if (filterMonth) {
        filteredRecords = filteredRecords.filter(r => r.date.startsWith(filterMonth));
    }

    if (filteredRecords.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">暂无记录</div>
            </div>
        `;
        return;
    }

    container.innerHTML = filteredRecords.map(record => {
        const icon = record.type === 'income' ? '📥' : '📤';
        const categoryEmoji = record.category.split(' ')[0] || '💰';
        const sign = record.type === 'income' ? '+' : '-';
        const syncedBadge = record.synced ? '<span style="color: #10b981; font-size: 12px;">✓ 已同步</span>' : '';

        return `
            <div class="record-item ${record.type}">
                <div class="record-icon">${categoryEmoji}</div>
                <div class="record-info">
                    <div class="record-type">${record.type === 'income' ? '收入' : '支出'}</div>
                    <div class="record-category">${record.category}</div>
                    ${record.note ? `<div class="record-note">${record.note}</div>` : ''}
                </div>
                <div class="record-date">
                    <div>${formatDate(record.date)}</div>
                    ${syncedBadge}
                </div>
                <div class="record-amount">${sign}¥${record.amount.toFixed(2)}</div>
                <div class="record-actions">
                    <button class="btn-edit" onclick="editRecord(${record.id})">编辑</button>
                    <button class="btn-delete" onclick="deleteRecord(${record.id})">删除</button>
                </div>
            </div>
        `;
    }).join('');
}

function clearAllRecords() {
    if (!confirm('确定要清空所有记录吗？此操作不可恢复！')) return;
    state.records = [];
    localStorage.setItem('expenseRecords', JSON.stringify(state.records));
    renderRecordsList();
    updateQuickStats();
    showToast('已清空所有记录', 'success');
}

// ==================== 统计分析 ====================
function updateQuickStats() {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const monthRecords = state.records.filter(r => r.date.startsWith(yearMonth));
    const monthIncome = monthRecords.filter(r => r.type === 'income').reduce((sum, r) => sum + r.amount, 0);
    const monthExpense = monthRecords.filter(r => r.type === 'expense').reduce((sum, r) => sum + r.amount, 0);
    const monthBalance = monthIncome - monthExpense;

    document.getElementById('month-income').textContent = `¥${monthIncome.toFixed(2)}`;
    document.getElementById('month-expense').textContent = `¥${monthExpense.toFixed(2)}`;
    document.getElementById('month-balance').textContent = `¥${monthBalance.toFixed(2)}`;
}

function updateAnalysis() {
    const period = document.getElementById('analysis-period').value;
    const now = new Date();
    let startDate;

    if (period === 'week') {
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay());
        startDate.setHours(0, 0, 0, 0);
    } else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else {
        startDate = new Date('2000-01-01');
    }

    const filteredRecords = state.records.filter(r => new Date(r.date) >= startDate);

    const totalIncome = filteredRecords.filter(r => r.type === 'income').reduce((sum, r) => sum + r.amount, 0);
    const totalExpense = filteredRecords.filter(r => r.type === 'expense').reduce((sum, r) => sum + r.amount, 0);
    const totalBalance = totalIncome - totalExpense;

    document.getElementById('total-income').textContent = `¥${totalIncome.toFixed(2)}`;
    document.getElementById('total-expense').textContent = `¥${totalExpense.toFixed(2)}`;
    document.getElementById('total-balance').textContent = `¥${totalBalance.toFixed(2)}`;
    document.getElementById('total-count').textContent = filteredRecords.length;

    updateTrendChart(filteredRecords);
    updateCategoryChart(filteredRecords);
}

function updateTrendChart(records) {
    const ctx = document.getElementById('trend-chart').getContext('2d');

    // 按日期分组
    const grouped = {};
    records.forEach(r => {
        if (!grouped[r.date]) {
            grouped[r.date] = { income: 0, expense: 0 };
        }
        if (r.type === 'income') {
            grouped[r.date].income += r.amount;
        } else {
            grouped[r.date].expense += r.amount;
        }
    });

    const dates = Object.keys(grouped).sort();
    const incomeData = dates.map(d => grouped[d].income);
    const expenseData = dates.map(d => grouped[d].expense);

    if (state.trendChart) {
        state.trendChart.destroy();
    }

    state.trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: [
                {
                    label: '收入',
                    data: incomeData,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    fill: true,
                    tension: 0.4
                },
                {
                    label: '支出',
                    data: expenseData,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

function updateCategoryChart(records) {
    const ctx = document.getElementById('category-chart').getContext('2d');

    const expenseRecords = records.filter(r => r.type === 'expense');
    const grouped = {};
    expenseRecords.forEach(r => {
        if (!grouped[r.category]) {
            grouped[r.category] = 0;
        }
        grouped[r.category] += r.amount;
    });

    const categories = Object.keys(grouped).sort((a, b) => grouped[b] - grouped[a]);
    const data = categories.map(c => grouped[c]);

    if (state.categoryChart) {
        state.categoryChart.destroy();
    }

    state.categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
                    '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
                    '#f97316', '#6366f1', '#14b8a6'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        generateLabels: (chart) => {
                            const data = chart.data;
                            return data.labels.map((label, i) => ({
                                text: `${label}: ¥${data.datasets[0].data[i].toFixed(2)}`,
                                fillStyle: data.datasets[0].backgroundColor[i],
                                hidden: false,
                                index: i
                            }));
                        }
                    }
                }
            }
        }
    });
}

// ==================== 图表初始化 ====================
function initializeCharts() {
    // 图表会在切换到分析页面时初始化
}

// ==================== 飞书API集成 ====================
async function syncToFeishu() {
    const appId = document.getElementById('app-id').value.trim();
    const appSecret = document.getElementById('app-secret').value.trim();
    const bitableUrl = document.getElementById('bitable-url').value.trim();

    if (!appId || !appSecret || !bitableUrl) {
        showToast('请先配置飞书设置', 'error');
        switchTab('settings');
        return;
    }

    const unsyncedRecords = state.records.filter(r => !r.synced);
    if (unsyncedRecords.length === 0) {
        showToast('没有需要同步的记录', 'info');
        return;
    }

    try {
        // 检查 LocalStorage 是否可用
        try {
            localStorage.setItem('test', 'test');
            localStorage.removeItem('test');
        } catch (e) {
            throw new Error('Safari隐私模式已开启，请关闭隐私模式或使用其他浏览器');
        }

        showToast(`正在同步 ${unsyncedRecords.length} 条记录...`, 'info');

        // 解析URL获取app_token和table_id
        const { appToken, tableId } = parseFeishuUrl(bitableUrl);
        if (!appToken || !tableId) {
            throw new Error('飞书URL格式不正确');
        }

        console.log('开始同步到飞书...');
        console.log('App Token:', appToken);
        console.log('Table ID:', tableId);

        // 通过Netlify Function代理请求
        const tokenResponse = await fetch('/.netlify/functions/feishu-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: 'token',
                appId,
                appSecret
            })
        });

        if (!tokenResponse.ok) {
            throw new Error(`HTTP错误: ${tokenResponse.status} ${tokenResponse.statusText}`);
        }

        const tokenData = await tokenResponse.json();
        console.log('Token响应:', tokenData);

        if (tokenData.code !== 0) {
            throw new Error(`获取Token失败: ${tokenData.msg}`);
        }

        const accessToken = tokenData.tenant_access_token;

        // 获取表字段
        const fieldsResponse = await fetch('/.netlify/functions/feishu-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: 'fields',
                accessToken,
                appToken,
                tableId
            })
        });

        if (!fieldsResponse.ok) {
            throw new Error(`HTTP错误: ${fieldsResponse.status} ${fieldsResponse.statusText}`);
        }

        const fieldsData = await fieldsResponse.json();
        console.log('字段响应:', fieldsData);

        if (fieldsData.code !== 0) {
            throw new Error(`获取字段失败: ${fieldsData.msg}`);
        }

        const fields = fieldsData.data.items;
        state.tableFields = fields;

        // 批量上传记录
        const recordsToUpload = unsyncedRecords.map(record => {
            const recordFields = {
                类型: record.type === 'income' ? '收入' : '支出',
                金额: record.amount,
                日期: new Date(record.date).getTime(),
                备注: record.note || ''
            };

            // 处理分类（移除emoji）
            const categoryWithoutEmoji = record.category.replace(/[\u{1F300}-\u{1F9FF}]/gu, '').trim();
            recordFields.分类 = categoryWithoutEmoji;

            return {
                fields: recordFields
            };
        });

        console.log('准备上传记录:', recordsToUpload.length);

        const batchCreateResponse = await fetch('/.netlify/functions/feishu-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: 'create',
                accessToken,
                appToken,
                tableId,
                records: recordsToUpload
            })
        });

        if (!batchCreateResponse.ok) {
            throw new Error(`HTTP错误: ${batchCreateResponse.status} ${batchCreateResponse.statusText}`);
        }

        const batchCreateData = await batchCreateResponse.json();
        console.log('上传响应:', batchCreateData);

        if (batchCreateData.code !== 0) {
            throw new Error(`上传失败: ${batchCreateData.msg}`);
        }

        // 更新本地记录的同步状态
        state.records.forEach(record => {
            if (!record.synced) {
                record.synced = true;
            }
        });
        localStorage.setItem('expenseRecords', JSON.stringify(state.records));

        renderRecordsList();
        showToast(`成功同步 ${unsyncedRecords.length} 条记录`, 'success');
    } catch (error) {
        console.error('同步失败:', error);

        // Safari 特殊错误提示
        let errorMessage = error.message;
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            errorMessage = '网络请求失败，请检查网络连接或稍后重试';
        }

        showToast(`同步失败: ${errorMessage}`, 'error');

        // 显示详细错误信息
        if (navigator.userAgent.includes('Safari') && !navigator.userAgent.includes('Chrome')) {
            console.log('检测到Safari浏览器');
            console.log('完整错误信息:', error);
        }
    }
}

async function testConnection() {
    const appId = document.getElementById('app-id').value.trim();
    const appSecret = document.getElementById('app-secret').value.trim();
    const bitableUrl = document.getElementById('bitable-url').value.trim();

    const statusDiv = document.getElementById('connection-status');
    statusDiv.className = 'connection-status info';
    statusDiv.textContent = '正在测试连接...';

    try {
        // 检查 LocalStorage 是否可用
        try {
            localStorage.setItem('test', 'test');
            localStorage.removeItem('test');
        } catch (e) {
            throw new Error('Safari隐私模式已开启，请关闭隐私模式或使用其他浏览器');
        }

        if (!appId || !appSecret) {
            throw new Error('请填写App ID和App Secret');
        }

        if (!bitableUrl) {
            throw new Error('请填写多维表URL');
        }

        const { appToken, tableId } = parseFeishuUrl(bitableUrl);
        if (!appToken || !tableId) {
            throw new Error('飞书URL格式不正确');
        }

        console.log('开始连接飞书API...');
        console.log('App Token:', appToken);
        console.log('Table ID:', tableId);

        // 获取Token
        const tokenResponse = await fetch('/.netlify/functions/feishu-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: 'token',
                appId,
                appSecret
            })
        });

        if (!tokenResponse.ok) {
            throw new Error(`HTTP错误: ${tokenResponse.status} ${tokenResponse.statusText}`);
        }

        const tokenData = await tokenResponse.json();
        console.log('Token响应:', tokenData);

        if (tokenData.code !== 0) {
            throw new Error(`获取Token失败: ${tokenData.msg}`);
        }

        const accessToken = tokenData.tenant_access_token;

        // 获取字段
        const fieldsResponse = await fetch('/.netlify/functions/feishu-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: 'fields',
                accessToken,
                appToken,
                tableId
            })
        });

        if (!fieldsResponse.ok) {
            throw new Error(`HTTP错误: ${fieldsResponse.status} ${fieldsResponse.statusText}`);
        }

        const fieldsData = await fieldsResponse.json();
        console.log('字段响应:', fieldsData);

        if (fieldsData.code !== 0) {
            throw new Error(`获取字段失败: ${fieldsData.msg}`);
        }

        state.appToken = appToken;
        state.tableId = tableId;
        state.tableFields = fieldsData.data.items;

        statusDiv.className = 'connection-status success';
        statusDiv.textContent = `✓ 连接成功！表中共有 ${fieldsData.data.items.length} 个字段`;
        showToast('连接成功', 'success');
    } catch (error) {
        console.error('连接失败:', error);
        statusDiv.className = 'connection-status error';

        // Safari 特殊错误提示
        let errorMessage = error.message;
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            errorMessage = '网络请求失败，请检查网络连接';
        }

        statusDiv.textContent = `✗ 连接失败: ${errorMessage}`;
        showToast('连接失败: ' + errorMessage, 'error');

        // 显示详细错误信息
        if (navigator.userAgent.includes('Safari') && !navigator.userAgent.includes('Chrome')) {
            console.log('检测到Safari浏览器');
            console.log('完整错误信息:', error);
        }
    }
}

async function viewFields() {
    if (!state.tableFields) {
        showToast('请先测试连接', 'error');
        return;
    }

    const fieldsList = document.getElementById('fields-list');
    const fieldTypes = {
        1: '文本', 2: '数字', 3: '单选', 4: '多选', 5: '日期', 11: '日期时间'
    };

    fieldsList.innerHTML = state.tableFields.map(field => {
        const typeName = fieldTypes[field.type] || '其他';
        return `
            <div class="field-item">
                <div class="field-name">${field.field_name}</div>
                <div class="field-type">${typeName}</div>
            </div>
        `;
    }).join('');

    document.getElementById('fields-display').style.display = 'block';
}

function parseFeishuUrl(url) {
    try {
        // 检查URL中是否包含 /base/
        if (!url.includes('/base/')) {
            return { appToken: null, tableId: null };
        }

        const parts = url.split('/base/');
        if (parts.length < 2) return { appToken: null, tableId: null };

        const basePart = parts[1].split('?')[0];
        const appToken = basePart;

        let tableId = null;
        // 检查是否有查询参数
        if (parts[1].includes('?')) {
            const queryPart = parts[1].split('?')[1];
            const params = queryPart.split('&');
            for (const param of params) {
                if (param.startsWith('table=')) {
                    tableId = param.substring(6);
                    break;
                }
            }
        }

        return { appToken, tableId };
    } catch (error) {
        console.error('解析URL失败:', error);
        return { appToken: null, tableId: null };
    }
}

// ==================== 设置管理 ====================
function loadSettings() {
    const settings = JSON.parse(localStorage.getItem('feishuSettings') || '{}');
    if (settings.appId) document.getElementById('app-id').value = settings.appId;
    if (settings.appSecret) document.getElementById('app-secret').value = settings.appSecret;
    if (settings.bitableUrl) document.getElementById('bitable-url').value = settings.bitableUrl;
}

function saveSettings() {
    const settings = {
        appId: document.getElementById('app-id').value.trim(),
        appSecret: document.getElementById('app-secret').value.trim(),
        bitableUrl: document.getElementById('bitable-url').value.trim()
    };

    localStorage.setItem('feishuSettings', JSON.stringify(settings));
    showToast('设置已保存', 'success');
}

// ==================== 数据导入导出 ====================
function exportData() {
    const data = {
        records: state.records,
        settings: JSON.parse(localStorage.getItem('feishuSettings') || '{}'),
        exportTime: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expense-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('导出成功', 'success');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            if (data.records) {
                state.records = data.records;
                localStorage.setItem('expenseRecords', JSON.stringify(state.records));
                updateQuickStats();
                renderRecordsList();
            }

            if (data.settings) {
                localStorage.setItem('feishuSettings', JSON.stringify(data.settings));
                loadSettings();
            }

            showToast('导入成功', 'success');
        } catch (error) {
            console.error('导入失败:', error);
            showToast('导入失败: 文件格式不正确', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// ==================== 工具函数 ====================
function formatDate(dateStr) {
    const date = new Date(dateStr);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${month}月${day}日`;
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}
