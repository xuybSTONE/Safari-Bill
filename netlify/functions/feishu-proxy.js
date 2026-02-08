// Netlify Function - 飞书API代理
// 用于解决浏览器直接调用飞书API的CORS问题

const https = require('https');

// 飞书API基础URL
const FEISHU_BASE_URL = 'https://open.feishu.cn';

// 辅助函数：发送HTTPS请求
function makeRequest(url, options, data) {
    return new Promise((resolve, reject) => {
        const req = https.request(url, options, (res) => {
            let body = '';
            res.on('data', (chunk) => {
                body += chunk;
            });
            res.on('end', () => {
                try {
                    const json = JSON.parse(body);
                    resolve(json);
                } catch (error) {
                    reject(new Error('解析响应失败'));
                }
            });
        });

        req.on('error', (error) => {
            reject(error);
        });

        if (data) {
            req.write(JSON.stringify(data));
        }

        req.end();
    });
}

exports.handler = async (event, context) => {
    // 设置CORS头
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Type': 'application/json'
    };

    // 处理预检请求
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers,
            body: ''
        };
    }

    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: 'Method Not Allowed' })
        };
    }

    try {
        const body = JSON.parse(event.body);
        const { endpoint, appId, appSecret, accessToken, appToken, tableId, records } = body;

        let url;
        let options;
        let data;

        switch (endpoint) {
            case 'token':
                // 获取tenant_access_token
                url = `${FEISHU_BASE_URL}/open-apis/auth/v3/tenant_access_token/internal`;
                options = {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                };
                data = {
                    app_id: appId,
                    app_secret: appSecret
                };
                break;

            case 'fields':
                // 获取表的字段信息
                if (!accessToken) {
                    throw new Error('缺少accessToken');
                }
                url = `${FEISHU_BASE_URL}/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`;
                options = {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                };
                break;

            case 'create':
                // 批量创建记录
                if (!accessToken) {
                    throw new Error('缺少accessToken');
                }
                url = `${FEISHU_BASE_URL}/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_create`;
                options = {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    }
                };
                data = { records };
                break;

            default:
                throw new Error('不支持的端点');
        }

        // 发送请求
        const response = await makeRequest(url, options, data);

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify(response)
        };

    } catch (error) {
        console.error('代理错误:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                code: -1,
                msg: error.message
            })
        };
    }
};
