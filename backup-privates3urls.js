import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import sharp from "sharp";

const bucket = "taptiles-media";
const region = "us-east-2";
const cloudfrontDomain = "https://secure-cdn.usetaptile.com";
const supportedFormats = ["jpeg", "png", "webp"];

const s3 = new S3Client({ region });
const secretsClient = new SecretsManagerClient({ region });

const getCloudFrontKeyPair = async () => {
    const secretName = "prod/cloudfront/privateKey";
    const command = new GetSecretValueCommand({ SecretId: secretName });
    const response = await secretsClient.send(command);
    const secret = JSON.parse(response.SecretString);
    return {
        keyPairId: secret.keyPairId,
        privateKey: Buffer.from(secret.privateKey, 'base64').toString('utf-8')
    };
};

const checkIfOptimizedExists = async (bucket, key) => {
    try {
        const command = new HeadObjectCommand({ Bucket: bucket, Key: key });
        await s3.send(command);
        console.log(`Optimized file exists: ${key}`);
        return true;
    } catch (err) {
        if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
            return false;
        }
        console.error("Error checking optimized file existence:", err);
        throw err;
    }
};

export const handler = async (event) => {
    // tileId is the unique identifier for the tile (string tileHashId)
    const tileId = event.queryStringParameters.tileId;
    const fileId = event.queryStringParameters.fileId;
    const format = event.queryStringParameters.format;

    if (!tileId || !fileId || !format) {
        return {
            statusCode: 400,
            body: "Missing required parameters: tileId, fileId, or format"
        };
    }

    const key = `uploads/${tileId}/${fileId}`;

    if (!supportedFormats.includes(format)) {
        return {
            statusCode: 400,
            body: "Unsupported format. Supported formats are: jpeg, png, webp."
        };
    }

    const width = parseInt(event.queryStringParameters.width || "800", 10);
    const height = event.queryStringParameters.height
        ? parseInt(event.queryStringParameters.height, 10)
        : undefined;
    const fit = event.queryStringParameters.fit;

    const widthSuffix = width ? `w${width}` : "";
    const heightSuffix = height ? `h${height}` : "";
    const sizeSuffix = `${widthSuffix}${heightSuffix}`;
    const fitSuffix = fit ? `_${fit}` : "";
    const outputKey = key.replace(/\.[^/.]+$/, "") + `_${sizeSuffix}${fitSuffix}.${format}`;

    const exists = await checkIfOptimizedExists(bucket, outputKey);
    if (!exists) {
        const inputCommand = new GetObjectCommand({ Bucket: bucket, Key: key });
        const s3Response = await s3.send(inputCommand);
        if (!s3Response || !s3Response.Body) {
            return {
                statusCode: 404,
                body: "File not found in S3 (no body)"
            };
        }

        const streamToBuffer = async (stream) => {
            return new Promise((resolve, reject) => {
                const chunks = [];
                stream.on("data", (chunk) => chunks.push(chunk));
                stream.on("end", () => resolve(Buffer.concat(chunks)));
                stream.on("error", reject);
            });
        };

        const imageBuffer = await streamToBuffer(s3Response.Body);

        const transformedBuffer = await sharp(imageBuffer)
            .resize({ width, ...(height ? { height } : {}), ...(fit ? { fit } : {}) })
            .toFormat(format, format === "jpeg" ? { progressive: true } : {})
            .toBuffer();

        console.log(`Transformed image will be saved as: ${outputKey}`);
        await s3.send(new PutObjectCommand({
            Bucket: bucket,
            Key: outputKey,
            Body: transformedBuffer,
            ContentType: `image/${format}`
        }));
    }

    const { getSignedUrl: getCloudFrontSignedUrl } = await import("@aws-sdk/cloudfront-signer");

    const { keyPairId, privateKey } = await getCloudFrontKeyPair();

    const signedUrl = getCloudFrontSignedUrl({
        url: `${cloudfrontDomain}/${outputKey}`,
        dateLessThan: new Date(Date.now() + 3600 * 1000),
        keyPairId,
        privateKey
    });

    return {
        statusCode: 302,
        headers: {
            Location: signedUrl
        }
    };

};