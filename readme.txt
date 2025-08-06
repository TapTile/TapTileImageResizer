docker buildx build --platform linux/amd64 --provenance=false -t taptile-image-resizer .
docker run -v ~/.aws:/root/.aws:ro -p 9000:8080 taptile-image-resizer

curl -XPOST "http://localhost:9000/2015-03-31/functions/function/invocations" \
  -H "Content-Type: application/json" \
  -d '{
    "queryStringParameters": {
      "tileId": "2jqcn",
      "fileId": "After intro text.jpeg",
      "format": "jpeg",
      "width": "294",
      "height": "294"
    }
  }'


  aws lambda invoke \
  --function-name taptile-image-resizer \
  --cli-binary-format raw-in-base64-out \
  --payload '{
    "queryStringParameters": {
      "tileId": "2jqcn",
      "fileId": "After intro text.jpeg",
      "format": "jpeg",
      "width": "294",
      "height": "294"
    }
  }' \
  response.json

  