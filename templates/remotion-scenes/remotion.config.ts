import {Config} from '@remotion/cli/config';

// JPEG intermediate frames are much faster than PNG and we never need alpha.
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
// yuv420p + h264 = plays everywhere (YouTube, QuickTime, browsers).
Config.setPixelFormat('yuv420p');
Config.setCodec('h264');
