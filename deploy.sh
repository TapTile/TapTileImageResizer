aws ecr get-login-password --region us-east-2 | docker login --username AWS --password-stdin 976283917913.dkr.ecr.us-east-2.amazonaws.com
docker buildx build --platform linux/amd64 --provenance=false -t taptile-image-resizer .
docker tag taptile-image-resizer:latest 976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest
docker push 976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest
aws lambda update-function-code --function-name taptile-image-resizer --image-uri 976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest
